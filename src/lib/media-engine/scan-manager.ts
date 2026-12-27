import { useSettingsStore } from '@/features/settings/store/settings.store';
import { clearMediaFileCache, markMediaFilesPresent } from '@/features/media-lists/services/media-file.service';
import type { FolderMediaType, Track } from '@/lib/db/schema';
import { useScanProgressStore } from '@/stores/scan-progress-store';
import { getKeyValueStorage } from '@/lib/storage/mmkv';
import { perfEvent, perfMark, perfMeasure, perfSampleMemory } from '@/lib/perf';

import {
  isHiddenAsset,
  queryMetadataPage,
  resolveTracks,
  dedupeKey,
  isUnchanged,
  mergeExisting,
  collectAllAssetIds,
  existingToTrack,
  isProviderUnchanged,
  FIRST_PAGE_SIZE,
  SCAN_PAGE_SIZE,
} from './discovery';
import * as MediaLibrary from 'expo-media-library';
import { upsertTracks, pruneMissingTracks, loadExistingIndex } from './indexer';
import { enrichPendingRows } from './enrichment';
import { decidePrune } from './reconcile';
import { publishDerived, publishPatch, publishRemoved, shouldPublish } from './publish';

import { getScanMeta, setScanMeta } from './sync-meta';
import { readCheckpoint, writeCheckpoint, clearCheckpoint } from './checkpoint';

import type { ScanKind } from './types';
export type { ScanKind } from './types';

const SCAN_THROTTLE_MS = 30_000;
const SCAN_META_ID = 'deep-player-scans';
/** Checkpoint (full seenIds JSON) is written at most this often during a scan. */
const CHECKPOINT_INTERVAL_MS = 2_000;
const LAST_SCAN_KEY_PREFIX = 'lastScanAt:';
const MEDIA_KINDS: readonly FolderMediaType[] = ['music', 'video'];

export type ScanOptions = { force?: boolean; mode?: 'full' | 'delta' };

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

function coveredKinds(kind: ScanKind): readonly FolderMediaType[] {
  return kind === 'all' ? MEDIA_KINDS : [kind];
}

function cancelRequested(): boolean {
  return useScanProgressStore.getState().cancelRequested;
}

async function scan(
  mediaType: FolderMediaType,
  shouldCancel: () => boolean = () => false,
  mode: 'full' | 'delta' = 'full',
): Promise<Track[]> {
  const folders = useSettingsStore.getState().settings.folders;
  const { found: foundSoFar, processed: processedSoFar } = useScanProgressStore.getState();
  const report = useScanProgressStore.getState().update;
  const startMark = `scan:${mediaType}:start`;
  perfMark(startMark);

  const existingById = await loadExistingIndex(mediaType);
  const seenDedupeKeys = folders.detectDuplicates ? new Set<string>() : null;

  // Delta mode: only fetch assets modified since the last successful sync,
  // with a safety overlap to catch clock/metadata edge cases.
  let effectiveMode: 'full' | 'delta' = mode;
  let cutoffSeconds: number | undefined;
  if (mode === 'delta') {
    const marker = await getScanMeta(`lastSuccessfulSyncAt:${mediaType}`);
    if (!marker) {
      effectiveMode = 'full';
    } else {
      const lastMs = Number(marker);
      const overlapMs = 10 * 60 * 1000;
      cutoffSeconds = Math.floor((lastMs - overlapMs) / 1000);
      if (cutoffSeconds < 0) cutoffSeconds = 0;
    }
  }
  const currentMarker = await getScanMeta(`lastSuccessfulSyncAt:${mediaType}`);

  // Checkpoint/resume: reuse a recent, consistent checkpoint if present.
  const checkpointKey = mediaType;
  const checkpoint = readCheckpoint(checkpointKey);
  let runId = `${mediaType}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const seenIds = new Set<string>();
  const skippedIds = new Set<string>();
  let pagesCompleted = 0;
  let found = 0;
  let processed = 0;
  let offset = 0;
  if (
    checkpoint &&
    checkpoint.mode === mode &&
    checkpoint.kind === mediaType &&
    checkpoint.markerValue === currentMarker
  ) {
    runId = checkpoint.runId;
    offset = checkpoint.lastOffset;
    pagesCompleted = checkpoint.counts?.pages ?? 0;
    found = checkpoint.counts?.seen ?? 0;
    processed = checkpoint.counts?.resolved ?? 0;
    if (checkpoint.seenIds) for (const id of checkpoint.seenIds) seenIds.add(id);
    if (checkpoint.skippedIds) for (const id of checkpoint.skippedIds) skippedIds.add(id);
  }

  const scanned: Track[] = [];
  let publishDirty = false;
  let hadChanges = false;
  let lastPublishedAt = 0;
  let batchChangedIds: string[] = [];
  let pruned = false;

  const discoveryStart = `scan:${mediaType}:discovery`;
  perfMark(discoveryStart);

  let lastCheckpointAt = 0;
  let lastSeenId: string | null = null;
  let checkpointDirty = false;
  const fetchPage = (pageOffset: number, limit: number) =>
    queryMetadataPage(mediaType, pageOffset, limit, {
      mode: effectiveMode,
      cutoffSeconds,
    });

  // Small first page for fast first paint, then full pages with one page
  // lookahead prefetch while the current one is being resolved and saved.
  let pageLimit = FIRST_PAGE_SIZE;
  let nextPage: Promise<import('expo-media-library').AssetMetadata[]> | null = fetchPage(offset, pageLimit);

  for (;;) {
    if (shouldCancel()) break;
    report({ phase: 'searching' });
    const pending = nextPage;
    nextPage = null;
    if (!pending) break;
    const currentLimit = pageLimit;
    const page = await pending;
    if (page.length === 0) break;
    if (shouldCancel()) break;
    offset += page.length;
    if (page.length === currentLimit) {
      pageLimit = SCAN_PAGE_SIZE;
      nextPage = fetchPage(offset, pageLimit);
      // Avoid an unhandled rejection if the scan is cancelled before this await.
      nextPage.catch(() => undefined);
    }
    found += page.length;
    report({ found: foundSoFar + found });
    perfEvent(`scan:${mediaType}:seen:${found}`);

    const metadata: import('expo-media-library').AssetMetadata[] = [];
    for (const item of page) {
      if (!folders.includeHidden && isHiddenAsset(item)) {
        seenIds.add(item.id);
        continue;
      }
      metadata.push(item);
    }

    // Zero native calls for rows whose provider modification time and duration
    // match the index. Their stored URI and tags are reused verbatim.
    const candidates: import('expo-media-library').AssetMetadata[] = [];
    const pageTracks: Track[] = [];
    const filenameBackfills: Track[] = [];
    let unchanged = 0;
    for (const item of metadata) {
      const existing = existingById.get(item.id);
      if (existing && isProviderUnchanged(item, existing)) {
        unchanged += 1;
        seenIds.add(item.id);
        const track = existingToTrack(existing, mediaType);
        // Keep duplicate detection aware of already indexed unchanged files.
        if (seenDedupeKeys) seenDedupeKeys.add(dedupeKey(track));
        // Backfill the provider filename after a schema upgrade without a URI lookup.
        if ((existing.filename ?? '') !== (item.filename ?? '')) {
          track.filename = item.filename ?? '';
          filenameBackfills.push(track);
          pageTracks.push(track);
        }
        scanned.push(track);
        continue;
      }
      candidates.push(item);
    }
    if (unchanged > 0) perfEvent(`scan:${mediaType}:unchanged:${unchanged}`);

    report({ phase: 'reading' });
    let resolved: Track[] = [];
    if (candidates.length > 0) {
      resolved = await resolveTracks(
        candidates,
        mediaType,
        existingById,
        (pageProcessed) => {
          report({ processed: processedSoFar + processed + pageProcessed });
        },
        shouldCancel,
        (assetId) => skippedIds.add(assetId),
      );
    }
    if (shouldCancel()) break;
    processed += metadata.length;
    perfEvent(`scan:${mediaType}:resolved:${resolved.length}`);

    for (const track of resolved) seenIds.add(track.id);

    if (seenDedupeKeys) {
      const deduped: Track[] = [];
      for (const track of resolved) {
        const key = dedupeKey(track);
        if (seenDedupeKeys.has(key)) continue;
        seenDedupeKeys.add(key);
        deduped.push(track);
      }
      resolved = deduped;
    }

    const toUpsert: Track[] = [...filenameBackfills];
    for (const track of resolved) {
      const existing = existingById.get(track.id);
      if (!existing || !isUnchanged(track, existing)) {
        toUpsert.push(track);
        pageTracks.push(track);
      } else {
        perfEvent(`scan:${mediaType}:reused`);
        pageTracks.push(mergeExisting(track, existing));
      }
    }

    if (shouldCancel()) break;
    const indexingStart = `scan:${mediaType}:indexing`;
    perfMark(indexingStart);
    if (toUpsert.length > 0) {
      report({ phase: 'saving' });
      await upsertTracks(toUpsert);
      batchChangedIds.push(...toUpsert.map((t) => t.id));
    }
    perfMeasure(`scan:${mediaType}:indexing`, indexingStart);
    scanned.push(...pageTracks);
    pagesCompleted += 1;
    if (toUpsert.length > 0) {
      publishDirty = true;
      hadChanges = true;
    }
    const now = Date.now();
    if (shouldPublish(publishDirty, pagesCompleted, lastPublishedAt, now)) {
      await publishPatch(batchChangedIds);
      batchChangedIds = [];
      lastPublishedAt = now;
      publishDirty = false;
      perfEvent(`scan:${mediaType}:publish`);
      if (pagesCompleted === 1) {
        perfMeasure(`scan:${mediaType}:firstVisible`, startMark);
      }
    }

    // Write a checkpoint periodically so an interrupted run can resume without
    // serializing the full id set to disk after every page.
    lastSeenId = page[page.length - 1]?.id ?? null;
    checkpointDirty = true;
    const nowCheckpoint = Date.now();
    if (nowCheckpoint - lastCheckpointAt >= CHECKPOINT_INTERVAL_MS) {
      lastCheckpointAt = nowCheckpoint;
      checkpointDirty = false;
      writeCheckpoint(checkpointKey, {
        runId,
        kind: mediaType as unknown as ScanKind,
        mode,
        lastOffset: offset,
        lastId: lastSeenId,
        seenIds: [...seenIds],
        skippedIds: [...skippedIds],
        counts: { pages: pagesCompleted, seen: found, resolved: processed },
        markerValue: currentMarker,
      });
    }

    if (page.length < currentLimit) break;
  }

  if (shouldCancel() && checkpointDirty) {
    writeCheckpoint(checkpointKey, {
      runId,
      kind: mediaType as unknown as ScanKind,
      mode,
      lastOffset: offset,
      lastId: lastSeenId,
      seenIds: [...seenIds],
      skippedIds: [...skippedIds],
      counts: { pages: pagesCompleted, seen: found, resolved: processed },
      markerValue: currentMarker,
    });
  }
  if (nextPage) nextPage.catch(() => undefined);
  if (batchChangedIds.length > 0) {
    await publishPatch(batchChangedIds);
    batchChangedIds = [];
  }

  perfMeasure(`scan:${mediaType}:discovery`, discoveryStart);

  // Deferred stage: tag extraction, video thumbnails and missing size stats run
  // only after essential rows have been indexed and published. Rows interrupted
  // here keep metadataStatus = 0 and resume on the next scan.
  const enrichmentStart = `scan:${mediaType}:enrichment`;
  perfMark(enrichmentStart);
  if (!shouldCancel()) {
    await enrichPendingRows(mediaType, shouldCancel);
  }
  perfMeasure(`scan:${mediaType}:enrichment`, enrichmentStart);

  const reconcileStart = `scan:${mediaType}:reconcile`;
  perfMark(reconcileStart);
  if (effectiveMode === 'full' && !shouldCancel() && found > 0) {
    const missing = decidePrune(existingById, seenIds, skippedIds);
    if (missing.length > 0) {
      report({ phase: 'saving' });
      await pruneMissingTracks(missing);
      await publishRemoved(missing);
      pruned = true;
      perfEvent(`scan:${mediaType}:pruned`);
    }
  }
  perfMeasure(`scan:${mediaType}:reconcile`, reconcileStart);

  const presentationStart = `scan:${mediaType}:presentation`;
  perfMark(presentationStart);
  // Incremental derived view sync replaces the full library reload. Keeps vault
  // pruning, generated series folders and playlist/folder links consistent.
  if (!shouldCancel() && (hadChanges || pruned)) {
    await publishDerived();
  }
  perfMeasure(`scan:${mediaType}:presentation`, presentationStart);

  if (!shouldCancel()) {
    await setScanMeta(`lastSuccessfulSyncAt:${mediaType}`, String(Date.now()));
    if (effectiveMode === 'full') {
      await setScanMeta(`lastFullSyncAt:${mediaType}`, String(Date.now()));
    }
    clearCheckpoint(checkpointKey);
  }

  perfMeasure(`scan:${mediaType}:duration`, startMark);
  perfEvent(`scan:${mediaType}:pages:${pagesCompleted}`);
  return scanned;
}

export async function sweepDeletes(mediaType: FolderMediaType): Promise<number> {
  const seenIds = await collectAllAssetIds(mediaType);
  const existingById = await loadExistingIndex(mediaType);
  const skippedIds = new Set<string>();
  const missing = decidePrune(existingById, seenIds, skippedIds);
  if (missing.length > 0) {
    await pruneMissingTracks(missing);
  }
  return missing.length;
}

export async function scanLibrary(
  shouldCancel: () => boolean = () => false,
  mode: 'full' | 'delta' = 'full',
): Promise<Track[]> {
  return scan('music', shouldCancel, mode);
}

export async function scanVideos(
  shouldCancel: () => boolean = () => false,
  mode: 'full' | 'delta' = 'full',
): Promise<Track[]> {
  return scan('video', shouldCancel, mode);
}

async function runScan(kind: ScanKind, options: ScanOptions = {}): Promise<Track[]> {
  perfMark('scan:run:start');
  perfEvent('scan:started');
  useScanProgressStore.getState().start(kind);
  const isCancelled = () => cancelRequested();

  let mode: 'full' | 'delta' = options.mode ?? 'full';
  if (options.force) mode = 'full';

  // Granular/limited permission scope invalidates delta state: force a full run.
  try {
    const perm = await MediaLibrary.getPermissionsAsync();
    if (perm.accessPrivileges === 'limited') mode = 'full';
  } catch {
    // Permission read failure: keep chosen mode.
  }

  try {
    const tracks: Track[] = [];
    if (kind !== 'video' && !isCancelled()) tracks.push(...(await scanLibrary(isCancelled, mode)));
    if (kind !== 'music' && !isCancelled()) tracks.push(...(await scanVideos(isCancelled, mode)));
    if (isCancelled()) {
      useScanProgressStore.getState().cancel();
      return tracks;
    }
    clearMediaFileCache();
    markMediaFilesPresent(tracks);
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
let activeScan: Promise<Track[]> | null = null;
let activeScanKind: ScanKind | null = null;
let activeScanMode: 'full' | 'delta' | null = null;

export function scanMedia(kind: ScanKind, options: ScanOptions = {}): Promise<Track[]> {
  const now = Date.now();
  if (
    !options.force &&
    coveredKinds(kind).every((covered) => now - readLastScanAt(covered) < SCAN_THROTTLE_MS)
  ) {
    perfEvent('scan:throttled');
    return Promise.resolve([]);
  }

  const mode = options.mode ?? 'full';

  if (activeScan && (activeScanKind === kind || activeScanKind === 'all') && activeScanMode === mode) {
    perfEvent('scan:coalesced');
    return activeScan;
  }

  const claimed = coveredKinds(kind).map(
    (covered) => [covered, readLastScanAt(covered)] as const,
  );
  for (const [covered] of claimed) writeLastScanAt(covered, now);
  const task = scanQueue.then(() => runScan(kind, options));
  activeScan = task;
  activeScanKind = kind;
  activeScanMode = mode;
  const clearActive = () => {
    if (activeScan === task) {
      activeScan = null;
      activeScanKind = null;
      activeScanMode = null;
    }
  };
  const rollbackClaim = () => {
    clearActive();
    for (const [covered, previous] of claimed) writeLastScanAt(covered, previous);
  };
  void task.then(clearActive, rollbackClaim);
  scanQueue = task.then(
    () => undefined,
    () => undefined,
  );

  return task;
}