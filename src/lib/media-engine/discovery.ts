import { File } from 'expo-file-system';
import {
  Asset,
  AssetField,
  type AssetMetadata,
  AssetUriVersion,
  MediaType,
  Query,
} from 'expo-media-library';

import type { FolderMediaType, Track } from '@/lib/db/schema';
import { folderKeyFromUri } from '@/lib/vault/vault-paths';
import { msDuration } from '@/utils/format';

const EXTENSION_RE = /\.[^.]+$/;
export const SCAN_PAGE_SIZE = 500;
/** Smaller first page so the first visible results are published quickly. */
export const FIRST_PAGE_SIZE = 100;
/** Max in-flight URI lookups. A continuous pool keeps the native bridge busy
 * across the whole page instead of waiting for the slowest asset in a fixed
 * batch before starting the next one. */
export const URI_RESOLVE_CONCURRENCY = 24;
/** Progress is reported to the store at most once per this many resolved assets. */
const PROGRESS_EVERY = 32;

/** Media-library metadata has no hidden flag; dot-prefixed names are the reliable signal. */
export function isHiddenAsset(item: AssetMetadata): boolean {
  return Boolean(item.filename?.startsWith('.'));
}

/** Dedupe key for collapsing repeated copies of the same media file during a scan. */
export function dedupeKey(track: Track): string {
  return `${track.uri}|${track.size}|${Math.round(track.durationMs)}`;
}

/** Reads an asset's byte size, falling back to zero when the media store hides it.
 * Called only in the deferred enrichment phase, never during initial discovery. */
export function readFileSize(uri: string): number {
  try {
    // `.size` only checks existence and length. `.info()` also runs permission
    // checks and reads timestamps, and measured ~46 ms per file vs ~2 ms here.
    return new File(uri).size ?? 0;
  } catch {
    return 0;
  }
}

function providerModifiedMs(item: AssetMetadata): number {
  return item.modificationTime ? item.modificationTime * 1000 : 0;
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
    filename,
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
    vaultFolderKey: folderKeyFromUri(uri),
    uri,
    artworkUri: null,
    localUri: null,
    favorite: metadata.isFavorite,
    mediaType,
    addedAt: metadata.creationTime ? metadata.creationTime * 1000 : Date.now(),
    hidden: false,
    dateModified: providerModifiedMs(metadata),
    folderPath: (() => {
      const idx = uri.lastIndexOf('/');
      return idx > 0 ? uri.slice(0, idx) : null;
    })(),
    metadataStatus: 0,
  };
}

export type DiscoveryOptions = {
  mode?: 'full' | 'delta';
  /** Provider modification time cutoff in seconds (delta mode). */
  cutoffSeconds?: number;
};

export async function collectAllAssetIds(mediaType: FolderMediaType): Promise<Set<string>> {
  const ids = new Set<string>();
  let offset = 0;
  for (;;) {
    const page = await queryMetadataPage(mediaType, offset, SCAN_PAGE_SIZE, { mode: 'full' });
    if (page.length === 0) break;
    for (const item of page) ids.add(item.id);
    offset += page.length;
    if (page.length < SCAN_PAGE_SIZE) break;
  }
  return ids;
}

export async function queryMetadataPage(
  mediaType: FolderMediaType,
  offset: number,
  limit: number,
  options?: DiscoveryOptions,
): Promise<AssetMetadata[]> {
  const nativeMediaType = mediaType === 'video' ? MediaType.VIDEO : MediaType.AUDIO;
  const mode = options?.mode ?? 'full';
  let q = new Query().eq(AssetField.MEDIA_TYPE, nativeMediaType);
  if (mode === 'delta' && typeof options?.cutoffSeconds === 'number') {
    q = q.gte(AssetField.MODIFICATION_TIME, options.cutoffSeconds);
  }
  // Newest first: newly added or modified files are published immediately.
  q = q.orderBy({
    key: mode === 'delta' ? AssetField.MODIFICATION_TIME : AssetField.CREATION_TIME,
    ascending: false,
  });
  return q.limit(limit).offset(offset).exeForMetadata();
}

/**
 * Resolving every asset field with a separate native call was enough to stall
 * and sometimes kill Expo Go on large libraries. Metadata is cheap, and URIs
 * are resolved in wide batches before a prepared database write afterwards.
 */
export async function resolveTracks(
  metadata: AssetMetadata[],
  mediaType: FolderMediaType,
  existingById: Map<string, ExistingTrackRow>,
  onProgress?: (processed: number) => void,
  shouldCancel: () => boolean = () => false,
  /** Receives the id of every asset whose URI could not be resolved. */
  onSkipped?: (assetId: string) => void,
): Promise<Track[]> {
  const results: (Track | null)[] = new Array(metadata.length).fill(null);
  let skipped = 0;
  let processed = 0;
  let next = 0;

  const resolveOne = async (item: AssetMetadata): Promise<Track | null> => {
    try {
      const existing = existingById.get(item.id);
      const durationMs = msDuration(item.duration);
      // Original assets avoid slow-motion/trimmed video exports on iOS.
      const uri = await new Asset(item.id).getUri({ version: AssetUriVersion.ORIGINAL });
      if (!uri) throw new Error('Empty asset URI');
      const sameFile = existing != null && existing.uri === uri && existing.durationMs === durationMs;
      // Size stats are deferred to enrichment, so only reuse a known stored size.
      const size = sameFile && existing.size > 0 ? existing.size : 0;
      return metadataToTrack(item, mediaType, uri, size);
    } catch {
      skipped += 1;
      onSkipped?.(item.id);
      return null;
    }
  };

  const worker = async (): Promise<void> => {
    for (;;) {
      if (shouldCancel()) return;
      const index = next;
      next += 1;
      if (index >= metadata.length) return;
      const item = metadata[index];
      results[index] = await resolveOne(item);
      processed += 1;
      if (processed % PROGRESS_EVERY === 0) onProgress?.(processed);
    }
  };

  const workerCount = Math.min(URI_RESOLVE_CONCURRENCY, metadata.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  const tracks: Track[] = [];
  for (const track of results) {
    if (track) tracks.push(track);
  }
  if (processed > 0) onProgress?.(processed);

  if (metadata.length > 0 && tracks.length === 0) {
    throw new Error('Unable to resolve media URIs');
  }
  if (skipped > 0) {
    console.warn(`Skipped ${skipped} media asset(s) with unavailable URIs`);
  }

  return tracks;
}

export type ExistingTrackRow = {
  id: string;
  uri: string;
  size: number;
  durationMs: number;
  title: string;
  filename?: string;
  vaultFolderKey?: string | null;
  artist: string;
  album: string;
  albumArtist: string;
  genre: string;
  mimeType: string | null;
  artworkUri: string | null;
  favorite: number;
  /** 1 for a user-hidden row. Hidden rows are never pruned. */
  hidden: number;
  /** Preserved so "date added" reflects first library import, not the last scan. */
  addedAt: number;
  localUri?: string | null;
  width?: number;
  height?: number;
  dateModified?: number;
  folderPath?: string | null;
  metadataStatus?: number;
};

/**
 * Zero native calls check for warm rescans. When the provider modification
 * time and duration both match the stored row, the file has not changed, so
 * its existing URI and tags can be reused directly without resolving a URI.
 */
export function isProviderUnchanged(item: AssetMetadata, existing: ExistingTrackRow): boolean {
  if (!existing.uri) return false;
  if (existing.durationMs !== msDuration(item.duration)) return false;
  const modifiedMs = providerModifiedMs(item);
  return modifiedMs > 0 && existing.dateModified === modifiedMs;
}

/** Rebuilds a displayable track from a stored index row without native I/O. */
export function existingToTrack(
  existing: ExistingTrackRow,
  mediaType: FolderMediaType,
): Track {
  const filename = existing.filename || existing.title || existing.id;
  return {
    id: existing.id,
    title: existing.title || filename.replace(EXTENSION_RE, '') || existing.id,
    filename: existing.filename,
    artist: existing.artist,
    album: existing.album,
    albumArtist: existing.albumArtist,
    genre: existing.genre,
    durationMs: existing.durationMs,
    width: existing.width ?? undefined,
    height: existing.height ?? undefined,
    size: existing.size,
    mimeType: existing.mimeType,
    vaultFolderKey: existing.vaultFolderKey,
    uri: existing.uri,
    artworkUri: existing.artworkUri,
    localUri: existing.localUri ?? null,
    favorite: Boolean(existing.favorite),
    mediaType,
    addedAt: existing.addedAt,
    hidden: Boolean(existing.hidden),
    dateModified: existing.dateModified,
    folderPath: existing.folderPath,
    metadataStatus: existing.metadataStatus,
  };
}

/** A stored row with the same uri and duration is the same file version, so its
 * tags/artwork can be reused instead of re-reading the file. Size 0 on either
 * side means a stat failed; uri + duration still identify the file. */
export function isUnchanged(track: Track, existing: ExistingTrackRow): boolean {
  if (existing.uri !== track.uri) return false;
  if (existing.durationMs !== track.durationMs) return false;
  if (track.size > 0 && existing.size > 0 && existing.size !== track.size) return false;
  return true;
}

/** Reuses stored tags/artwork/favorite for an unchanged file (rescan-safe persistence). */
export function mergeExisting(track: Track, existing: ExistingTrackRow): Track {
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
    // "Date added" is first time Deep Player indexed the file. Keep the
    // original value across rescans instead of replacing it with the media
    // store's creation time on every scan.
    addedAt: existing.addedAt > 0 ? existing.addedAt : track.addedAt,
    metadataStatus: Math.max(track.metadataStatus ?? 0, existing.metadataStatus ?? 0),
  };
}
