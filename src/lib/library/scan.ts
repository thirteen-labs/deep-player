import { File } from 'expo-file-system';
import {
  Asset,
  AssetField,
  type AssetMetadata,
  AssetUriVersion,
  MediaType,
  Query,
} from 'expo-media-library';

import {
  clearMediaFileCache,
  markMediaFilesPresent,
} from '@/features/media-lists/services/media-file.service';
import { useSettingsStore } from '@/features/settings/store/settings.store';
import { enqueueDbTask } from '@/lib/db/queue';
import { useDbStore } from '@/lib/db/store';
import { readMediaMetadataBatch } from '@/lib/metadata';
import { generateVideoThumbnails } from '@/lib/library/thumbnails';
import type { FolderMediaType, Track } from '@/lib/db/schema';
import { getDb } from '@/lib/db/schema';
import { useScanProgressStore } from '@/stores/scan-progress-store';
import { getKeyValueStorage } from '@/lib/storage/mmkv';
import { removeCachedPositions } from '@/lib/storage/playback-cache';
import { perfEvent, perfMark, perfMeasure, perfSampleMemory } from '@/lib/perf';
import { msDuration } from '@/utils/format';

const EXTENSION_RE = /\.[^.]+$/;
const SCAN_PAGE_SIZE = 500;
/** Automatic (foreground/startup) rescans within this window are skipped. */
const SCAN_THROTTLE_MS = 30_000;
const SCAN_META_ID = 'deep-player-scans';
const LAST_SCAN_KEY_PREFIX = 'lastScanAt:';
const MEDIA_KINDS: readonly FolderMediaType[] = ['music', 'video'];
/** URI + size resolution is cheap native calls, so batches can be wide. */
const URI_BATCH_SIZE = 64;
/** Rows per multi-row upsert statement (250 × 15 params stays well below SQLite limits). */
const UPSERT_CHUNK_ROWS = 250;

export type ScanKind = 'all' | 'music' | 'video';

/** Options for `scanMedia`. Manual rescans force past the automatic throttle. */
export type ScanOptions = { force?: boolean };

function readLastScanAt(kind: FolderMediaType): number {
  try {
    const raw = getKeyValueStorage(SCAN_META_ID).getString(`${LAST_SCAN_KEY_PREFIX}${kind}`);
    const value = raw ? Number(raw) : 0;
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

function writeLastScanAt(kind: FolderMediaType, at: number): void {
  try {
    getKeyValueStorage(SCAN_META_ID).set(`${LAST_SCAN_KEY_PREFIX}${kind}`, String(at));
  } catch {
    // A failed throttle write only means the next automatic scan will run.
  }
}

/** Kinds a scan request covers; `all` covers both music and video. */
function coveredKinds(kind: ScanKind): readonly FolderMediaType[] {
  return kind === 'all' ? MEDIA_KINDS : [kind];
}

/** True once the user has dismissed the progress modal. */
function cancelRequested(): boolean {
  return useScanProgressStore.getState().cancelRequested;
}

const UPSERT_COLUMNS =
  'id, title, artist, album, albumArtist, genre, durationMs, width, height, size, mimeType, uri, artworkUri, favorite, mediaType, addedAt, localUri';

const UPSERT_CONFLICT = `
  ON CONFLICT(id) DO UPDATE SET
    title = excluded.title,
    artist = excluded.artist,
    album = excluded.album,
    albumArtist = excluded.albumArtist,
    genre = excluded.genre,
    durationMs = excluded.durationMs,
    width = CASE WHEN excluded.width > 0 THEN excluded.width ELSE tracks.width END,
    height = CASE WHEN excluded.height > 0 THEN excluded.height ELSE tracks.height END,
    size = CASE WHEN excluded.size > 0 THEN excluded.size ELSE tracks.size END,
    mimeType = excluded.mimeType,
    uri = excluded.uri,
    artworkUri = COALESCE(excluded.artworkUri, tracks.artworkUri),
    favorite = excluded.favorite,
    mediaType = excluded.mediaType,
    addedAt = excluded.addedAt,
    localUri = COALESCE(excluded.localUri, tracks.localUri)`;

const UPSERT_ROW_PLACEHOLDER = '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';

/** The stored fields needed to spot unchanged files and reuse their tags. */
type ExistingTrackRow = {
  id: string;
  uri: string;
  size: number;
  durationMs: number;
  title: string;
  artist: string;
  album: string;
  albumArtist: string;
  genre: string;
  mimeType: string | null;
  artworkUri: string | null;
  favorite: number;
  /** 1 for a user-hidden row. Hidden rows are never pruned. */
  hidden: number;
};

/** Reads an asset's byte size, falling back to zero when the media store hides it. */
async function getFileSize(uri: string): Promise<number> {
  try {
    return (await new File(uri).info()).size ?? 0;
  } catch {
    return 0;
  }
}

function metadataToTrack(
  metadata: AssetMetadata,
  mediaType: FolderMediaType,
  uri: string,
  size: number,
): Track {
  const filename = metadata.filename ?? metadata.id;

  return {
    id: metadata.id,
    title: filename.replace(EXTENSION_RE, '') || metadata.id,
    artist: '',
    album: '',
    albumArtist: '',
    genre: '',
    // `exeForMetadata()` returns milliseconds on Android and iOS (verified in
    // the bundled native code: Android AssetMapper copies the MediaStore
    // DURATION column, iOS AssetMapper.swift multiplies by 1000). Do not
    // multiply again; the old `* 1000` made every scanned file 1,000x too long.
    durationMs: msDuration(metadata.duration),
    width: metadata.width ?? undefined,
    height: metadata.height ?? undefined,
    size,
    mimeType: null,
    uri,
    artworkUri: null,
    localUri: null,
    favorite: metadata.isFavorite,
    mediaType,
    addedAt: metadata.creationTime ? metadata.creationTime * 1000 : Date.now(),
    hidden: false,
  };
}

/**
 * Resolving every asset field with a separate native call was enough to stall
 * and sometimes kill Expo Go on large libraries. Metadata is cheap, and URIs
 * are resolved in wide batches before a prepared database write afterwards.
 */
async function resolveTracks(
  metadata: AssetMetadata[],
  mediaType: FolderMediaType,
  onProgress?: (processed: number) => void,
  shouldCancel: () => boolean = () => false,
  /** Receives the id of every asset whose URI could not be resolved. */
  onSkipped?: (assetId: string) => void,
): Promise<Track[]> {
  const tracks: Track[] = [];
  let skipped = 0;
  let processed = 0;

  for (let offset = 0; offset < metadata.length; offset += URI_BATCH_SIZE) {
    if (shouldCancel()) break;
    const batch = metadata.slice(offset, offset + URI_BATCH_SIZE);
    const resolved = await Promise.all(
      batch.map(async (item) => {
        try {
          // Original assets avoid slow-motion/trimmed video exports on iOS.
          const uri = await new Asset(item.id).getUri({ version: AssetUriVersion.ORIGINAL });
          if (!uri) throw new Error('Empty asset URI');
          const size = await getFileSize(uri);
          return metadataToTrack(item, mediaType, uri, size);
        } catch {
          skipped += 1;
          onSkipped?.(item.id);
          return null;
        }
      }),
    );

    for (const track of resolved) {
      if (track) tracks.push(track);
    }
    processed += batch.length;
    onProgress?.(processed);
  }

  if (metadata.length > 0 && tracks.length === 0) {
    throw new Error('Unable to resolve media URIs');
  }
  if (skipped > 0) {
    console.warn(`Skipped ${skipped} media asset(s) with unavailable URIs`);
  }

  return tracks;
}

function trackParams(track: Track): (string | number | null)[] {
  return [
    track.id,
    track.title,
    track.artist,
    track.album,
    track.albumArtist,
    track.genre,
    track.durationMs,
    track.width ?? 0,
    track.height ?? 0,
    track.size,
    track.mimeType,
    track.uri,
    track.artworkUri,
    track.favorite ? 1 : 0,
    track.mediaType,
    track.addedAt,
    track.localUri,
  ];
}

/**
 * Writes tracks in multi-row INSERT statements inside one transaction. One
 * native call per chunk replaces one awaited round trip per row, which used
 * to dominate save time on large libraries.
 */
async function upsertTracks(tracks: Track[]): Promise<void> {
  if (tracks.length === 0) return;

  await enqueueDbTask(async () => {
    const db = await getDb();
    await db.withTransactionAsync(async () => {
      for (let offset = 0; offset < tracks.length; offset += UPSERT_CHUNK_ROWS) {
        const chunk = tracks.slice(offset, offset + UPSERT_CHUNK_ROWS);
        const placeholders = chunk.map(() => UPSERT_ROW_PLACEHOLDER).join(', ');
        const params = chunk.flatMap(trackParams);
        await db.runAsync(
          `INSERT INTO tracks (${UPSERT_COLUMNS}) VALUES ${placeholders}${UPSERT_CONFLICT}`,
          ...params,
        );
      }
    });
  });
}

/**
 * Deletes rows for files the media store no longer returns. Playlist, folder
 * and resume links go with them inside one transaction, so a deleted file
 * cannot leave dangling rows behind.
 */
async function pruneMissingTracks(trackIds: string[]): Promise<void> {
  if (trackIds.length === 0) return;

  await enqueueDbTask(async () => {
    const db = await getDb();
    await db.withTransactionAsync(async () => {
      for (let offset = 0; offset < trackIds.length; offset += UPSERT_CHUNK_ROWS) {
        const chunk = trackIds.slice(offset, offset + UPSERT_CHUNK_ROWS);
        const marks = chunk.map(() => '?').join(', ');
        await db.runAsync(`DELETE FROM playlistTracks WHERE trackId IN (${marks})`, ...chunk);
        await db.runAsync(`DELETE FROM folderTracks WHERE trackId IN (${marks})`, ...chunk);
        await db.runAsync(`DELETE FROM playbackState WHERE trackId IN (${marks})`, ...chunk);
        await db.runAsync(`DELETE FROM tracks WHERE id IN (${marks})`, ...chunk);
      }
    });
  });

  removeCachedPositions(trackIds);
  console.info(`Pruned ${trackIds.length} media row(s) that no longer exist`);
}

/** Media-library metadata has no hidden flag; dot-prefixed names are the reliable signal. */
function isHiddenAsset(item: AssetMetadata): boolean {
  return Boolean(item.filename?.startsWith('.'));
}

/** Dedupe key for collapsing repeated copies of the same media file during a scan. */
function dedupeKey(track: Track): string {
  return `${track.uri}|${track.size}|${Math.round(track.durationMs)}`;
}

/** Loads the stored row for every track of one media type, keyed by asset id. */
async function loadExistingIndex(mediaType: FolderMediaType): Promise<Map<string, ExistingTrackRow>> {
  return enqueueDbTask(async () => {
    const db = await getDb();
    const rows = await db.getAllAsync<ExistingTrackRow>(
      `SELECT id, uri, size, durationMs, title, artist, album, albumArtist, genre, mimeType, artworkUri, favorite, hidden
       FROM tracks WHERE mediaType = ?`,
      mediaType,
    );
    return new Map(rows.map((row) => [row.id, row]));
  });
}

/**
 * A stored row with the same uri and duration is the same file version, so its
 * tags/artwork can be reused instead of re-reading the file. Size 0 on either
 * side means a stat failed; uri + duration still identify the file.
 */
function isUnchanged(track: Track, existing: ExistingTrackRow): boolean {
  if (existing.uri !== track.uri) return false;
  if (existing.durationMs !== track.durationMs) return false;
  if (track.size > 0 && existing.size > 0 && existing.size !== track.size) return false;
  return true;
}

/** Reuses stored tags/artwork/favorite for an unchanged file (rescan-safe persistence). */
function mergeExisting(track: Track, existing: ExistingTrackRow): Track {
  return {
    ...track,
    title: existing.title || track.title,
    artist: existing.artist,
    album: existing.album,
    albumArtist: existing.albumArtist,
    genre: existing.genre,
    mimeType: existing.mimeType,
    artworkUri: existing.artworkUri,
    favorite: Boolean(existing.favorite),
  };
}

async function queryMetadataPage(
  mediaType: FolderMediaType,
  offset: number,
  limit: number,
): Promise<AssetMetadata[]> {
  const nativeMediaType = mediaType === 'video' ? MediaType.VIDEO : MediaType.AUDIO;
  return new Query()
    .eq(AssetField.MEDIA_TYPE, nativeMediaType)
    .orderBy(AssetField.CREATION_TIME)
    .limit(limit)
    .offset(offset)
    .exeForMetadata();
}

/**
 * Streams the media library one page at a time: query → resolve URIs → read
 * tags for new/changed files only → thumbnails → save. Each page is persisted
 * before the next is fetched, so a long first scan keeps its progress (and
 * holds one page in memory) instead of saving everything at the very end.
 */
async function scan(
  mediaType: FolderMediaType,
  shouldCancel: () => boolean = () => false,
): Promise<Track[]> {
  const folders = useSettingsStore.getState().settings.folders;
  const { found: foundSoFar, processed: processedSoFar } = useScanProgressStore.getState();
  const report = useScanProgressStore.getState().update;
  const startMark = `scan:${mediaType}:start`;
  perfMark(startMark);

  // Stored rows let unchanged files skip tag extraction and thumbnails.
  const existingById = await loadExistingIndex(mediaType);
  const seenDedupeKeys = folders.detectDuplicates ? new Set<string>() : null;

  const scanned: Track[] = [];
  // Throttled publishing keeps the UI current without rebuilding the whole
  // library after every 500-row page.
  let pagesCompleted = 0;
  let publishDirty = false;
  let lastPublishedAt = 0;
  let pruned = false;
  const PUBLISH_EVERY_PAGES = 2;
  const PUBLISH_INTERVAL_MS = 1500;
  // Ids the media store returned in this run, plus ids that could not be read.
  // Both sets keep the prune step from deleting a row for a live asset.
  const seenIds = new Set<string>();
  const skippedIds = new Set<string>();
  let found = 0;
  let processed = 0;
  let offset = 0;

  for (;;) {
    if (shouldCancel()) break;
    report({ phase: 'searching' });
    const page = await queryMetadataPage(mediaType, offset, SCAN_PAGE_SIZE);
    if (page.length === 0) break;
    if (shouldCancel()) break;
    offset += page.length;
    found += page.length;
    report({ found: foundSoFar + found });

    // Dot-prefixed files are left out of the library when includeHidden is off.
    // They still exist, so they count as seen and are never pruned.
    const metadata: AssetMetadata[] = [];
    for (const item of page) {
      if (!folders.includeHidden && isHiddenAsset(item)) {
        seenIds.add(item.id);
        continue;
      }
      metadata.push(item);
    }

    report({ phase: 'reading' });
    const resolved = await resolveTracks(
      metadata,
      mediaType,
      (pageProcessed) => {
        report({ processed: processedSoFar + processed + pageProcessed });
      },
      shouldCancel,
      (assetId) => skippedIds.add(assetId),
    );
    if (shouldCancel()) break;
    processed += metadata.length;

    // Record every resolved asset before dedupe. A copy that dedupe collapses
    // keeps its row, so the next scan does not delete and re-add it.
    for (const track of resolved) seenIds.add(track.id);

    // Dedupe across pages so repeated copies collapse to one library row.
    let pageTracks = resolved;
    if (seenDedupeKeys) {
      pageTracks = [];
      for (const track of resolved) {
        const key = dedupeKey(track);
        if (seenDedupeKeys.has(key)) continue;
        seenDedupeKeys.add(key);
        pageTracks.push(track);
      }
    }

    // Unchanged files reuse stored tags; only new/changed files are read.
    const changed: Track[] = [];
    pageTracks = pageTracks.map((track) => {
      const existing = existingById.get(track.id);
      if (!existing || !isUnchanged(track, existing)) {
        changed.push(track);
        return track;
      }
      return mergeExisting(track, existing);
    });

    // Media-store metadata has no embedded tags: fill artist/album/artwork from
    // the media files themselves before indexing, with bounded concurrency.
    if (changed.length > 0) {
      report({ phase: 'tagging' });
      const extracted = await readMediaMetadataBatch(changed.map((track) => track.uri));
      for (const track of changed) {
        const meta = extracted.get(track.uri);
        if (!meta) continue;
        track.title = meta.title || track.title;
        track.artist = meta.artist ?? track.artist;
        track.album = meta.album ?? track.album;
        track.albumArtist = meta.albumArtist ?? track.albumArtist;
        track.genre = meta.genre ?? track.genre;
        track.durationMs = track.durationMs || meta.durationMs || 0;
        track.mimeType = meta.mimeType ?? track.mimeType;
        track.artworkUri = meta.artworkUri ?? track.artworkUri;
      }
    }

    if (mediaType === 'video') {
      // Only fill gaps: embedded artwork (nexa metadata) always wins, and
      // unchanged videos already carry their stored artwork above.
      const needsThumbnail = changed.filter((track) => !track.artworkUri);
      if (needsThumbnail.length > 0) {
        report({ phase: 'thumbnails' });
        const thumbnails = await generateVideoThumbnails(needsThumbnail);
        for (const track of needsThumbnail) {
          const thumbnailUri = thumbnails.get(track.id);
          if (thumbnailUri && !track.artworkUri) track.artworkUri = thumbnailUri;
        }
      }
    }

    // Persist this page now: an interrupted scan never loses completed work.
    if (shouldCancel()) break;
    report({ phase: 'saving' });
    await upsertTracks(pageTracks);
    scanned.push(...pageTracks);
    // Publish progress on the first page, then at a throttled cadence. The
    // final publish below also covers pruning and any unpublished page.
    pagesCompleted += 1;
    publishDirty = true;
    const now = Date.now();
    const shouldPublish =
      pagesCompleted === 1 ||
      pagesCompleted % PUBLISH_EVERY_PAGES === 0 ||
      now - lastPublishedAt >= PUBLISH_INTERVAL_MS;
    if (shouldPublish) {
      await useDbStore.getState().load();
      lastPublishedAt = now;
      publishDirty = false;
    }

    if (page.length < SCAN_PAGE_SIZE) break;
  }

  // A row is deleted only when the store returned no asset with that id and the
  // id was not read, skipped, or hidden. A cancelled run, an empty store or a
  // failed read never prunes.
  if (!shouldCancel() && found > 0) {
    const missing: string[] = [];
    for (const [id, existing] of existingById) {
      if (seenIds.has(id) || skippedIds.has(id)) continue;
      // Hiding a track is a user decision, not a cache; the row stays.
      if (existing.hidden !== 0) continue;
      missing.push(id);
    }
    if (missing.length > 0) {
      report({ phase: 'saving' });
      await pruneMissingTracks(missing);
      pruned = true;
    }
  }

  // Publish any unpublished page or prune result. Cancelled runs publish only
  // their already-persisted partial progress.
  if (publishDirty || (!shouldCancel() && pruned)) {
    await useDbStore.getState().load();
  }

  perfMeasure(`scan:${mediaType}:duration`, startMark);
  return scanned;
}

/** Scans the device audio library and upserts tracks into the local SQLite library. */
export async function scanLibrary(shouldCancel: () => boolean = () => false): Promise<Track[]> {
  return scan('music', shouldCancel);
}

/** Scans the device media library for videos and upserts them into the local SQLite library. */
export async function scanVideos(shouldCancel: () => boolean = () => false): Promise<Track[]> {
  return scan('video', shouldCancel);
}

async function runScan(kind: ScanKind): Promise<Track[]> {
  perfMark('scan:run:start');
  perfEvent('scan:started');
  useScanProgressStore.getState().start(kind);
  const isCancelled = () => cancelRequested();
  try {
    const tracks: Track[] = [];
    if (kind !== 'video' && !isCancelled()) tracks.push(...(await scanLibrary(isCancelled)));
    if (kind !== 'music' && !isCancelled()) tracks.push(...(await scanVideos(isCancelled)));
    if (isCancelled()) {
      // Completed pages are already saved (C4 of the audit); stopping here is safe.
      useScanProgressStore.getState().cancel();
      return tracks;
    }
    // Files may have appeared or disappeared; invalidate cached existence checks.
    clearMediaFileCache();
    // Files this scan just returned exist; seed the cache so the missing-file
    // sweep skips a native check for each of them.
    markMediaFilesPresent(tracks);
    // Only the kinds this run covered count as scanned, so a music scan never
    // throttles the first video scan (and the reverse).
    for (const mediaType of coveredKinds(kind)) writeLastScanAt(mediaType, Date.now());
    useScanProgressStore.getState().finish();
    return tracks;
  } catch (error) {
    useScanProgressStore
      .getState()
      .fail(error instanceof Error ? error.message : 'Unable to fetch files');
    throw error;
  } finally {
    perfMeasure('scan:run:duration', 'scan:run:start');
    perfSampleMemory('scan:done');
  }
}

let scanQueue: Promise<void> = Promise.resolve();
/** The scan currently queued or running, so duplicates can coalesce onto it. */
let activeScan: Promise<Track[]> | null = null;
let activeScanKind: ScanKind | null = null;

/**
 * Runs one scan at a time across the whole app. Settings screens and the
 * Videos tab can both request a scan, and concurrent writes were making the
 * database (and the app) unstable.
 *
 * Automatic requests (startup, tab mount, foreground return) are throttled by
 * `lastScanAt`; explicit user rescans pass `force: true` to bypass it. The
 * throttle slot is claimed when a scan is accepted, not when it finishes, so
 * rapid foreground/background cycles cannot queue a scan per cycle. A request
 * that matches the in-flight scan joins it instead of queueing a second run.
 */
export function scanMedia(kind: ScanKind, options: ScanOptions = {}): Promise<Track[]> {
  const now = Date.now();
  if (
    !options.force &&
    coveredKinds(kind).every((covered) => now - readLastScanAt(covered) < SCAN_THROTTLE_MS)
  ) {
    perfEvent('scan:throttled');
    return Promise.resolve([]);
  }

  if (activeScan && (activeScanKind === kind || activeScanKind === 'all')) {
    perfEvent('scan:coalesced');
    return activeScan;
  }

  const claimed = coveredKinds(kind).map(
    (covered) => [covered, readLastScanAt(covered)] as const,
  );
  for (const [covered] of claimed) writeLastScanAt(covered, now);
  const task = scanQueue.then(() => runScan(kind));
  activeScan = task;
  activeScanKind = kind;
  const clearActive = () => {
    if (activeScan === task) {
      activeScan = null;
      activeScanKind = null;
    }
  };
  // A failed scan gives its throttle slot back, so a retry runs at once.
  const rollbackClaim = () => {
    clearActive();
    for (const [covered, previous] of claimed) writeLastScanAt(covered, previous);
  };
  void task.then(clearActive, rollbackClaim);
  // Keep the queue alive after failures so a bad scan cannot block later ones.
  scanQueue = task.then(
    () => undefined,
    () => undefined,
  );

  return task;
}
