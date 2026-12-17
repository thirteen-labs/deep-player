/**
 * Media tag extraction backed by @obsidian_north/nexa-metadata.
 *
 * Nexa owns format detection (magic bytes + extension), native MediaStore /
 * AVFoundation reads and tag normalization. This module maps its envelope onto
 * the fields Deep Player stores in SQLite.
 */
import {
  isNativeAvailable,
  Metadata,
  type Artwork,
  type MetadataResult,
  type ReadOptions,
} from '@obsidian_north/nexa-metadata';
import * as FileSystem from 'expo-file-system/legacy';

import { secondsToMs } from '@/utils/format';

import type { Track } from '@/lib/db/schema';

export type FetchedTrackMetadata = Partial<
  Pick<
    Track,
    'title' | 'artist' | 'album' | 'albumArtist' | 'genre' | 'artworkUri' | 'mimeType' | 'durationMs'
  >
>;

const MAX_JS_READ_BYTES = 25 * 1024 * 1024;

/** Fast reads keep artwork because the app renders it, but skip raw/chapter/stream payloads. */
const READ_OPTIONS: ReadOptions = {
  mode: 'fast',
  includeArtwork: true,
  includeRaw: false,
  includeChapters: false,
  includeStreams: false,
  includeDerived: false,
  includeHashes: false,
  useCache: true,
};

function trimmed(value: unknown): string | undefined {
  // Some native readers return arrays for tags such as genre.
  const candidate = Array.isArray(value) ? value[0] : value;
  if (typeof candidate !== 'string') return undefined;
  const result = candidate.trim();
  return result || undefined;
}

/** Stable, short file name for artwork extracted without a native file URI. */
function artworkName(key: string): string {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

function artworkExtension(mimeType?: string): string {
  if (mimeType?.includes('png')) return 'png';
  if (mimeType?.includes('webp')) return 'webp';
  return 'jpg';
}

/**
 * Native reads return artwork as a file URI. JS fallback parsers may only
 * return base64, which `expo-image` cannot render directly — save it locally.
 */
async function saveArtworkData(artwork: Artwork, key: string): Promise<string | undefined> {
  const base64 = artwork.data?.replace(/^data:[^,]+,/, '');
  // Guard against parser bugs returning a huge payload into the JS bridge.
  if (!base64 || base64.length > 3_000_000) return undefined;

  try {
    const dir = `${FileSystem.documentDirectory}artwork/`;
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    const uri = `${dir}${artworkName(key)}.${artworkExtension(artwork.mimeType)}`;
    await FileSystem.writeAsStringAsync(uri, base64, { encoding: FileSystem.EncodingType.Base64 });
    return uri;
  } catch {
    return undefined;
  }
}

async function resolveArtworkUri(result: MetadataResult, key: string): Promise<string | undefined> {
  const artwork = result.artwork;
  if (!artwork?.length) return undefined;
  const front = artwork.find((item) => item.type === 'front');
  const preferred = [front, ...artwork].filter((item): item is Artwork => Boolean(item));

  for (const item of preferred) {
    if (item.uri) return item.uri;
  }
  for (const item of preferred) {
    if (item.data) return await saveArtworkData(item, key);
  }
  return undefined;
}

async function toFetched(result: MetadataResult, key: string): Promise<FetchedTrackMetadata> {
  const common = result.common;
  const title = trimmed(common?.title);
  const artist = trimmed(common?.artist);
  const album = trimmed(common?.album);
  const albumArtist = trimmed(common?.albumArtist);
  const genre = trimmed(common?.genre);
  const artworkUri = await resolveArtworkUri(result, key);
  const mimeType = trimmed(result.file?.mimeType);
  const seconds =
    result.type === 'audio'
      ? result.audio?.duration
      : result.type === 'video'
        ? result.video?.duration
        : undefined;

  return {
    ...(title ? { title } : {}),
    ...(artist ? { artist } : {}),
    ...(album ? { album } : {}),
    ...(albumArtist ? { albumArtist } : {}),
    ...(genre ? { genre } : {}),
    ...(artworkUri ? { artworkUri } : {}),
    ...(mimeType ? { mimeType } : {}),
    ...(typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0
      ? { durationMs: secondsToMs(seconds) }
      : {}),
  };
}

/** Without the native module, parsers may buffer the file; guard huge media. */
async function canRead(uri: string): Promise<boolean> {
  if (isNativeAvailable()) return true;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    return !(info.exists && typeof info.size === 'number' && info.size > MAX_JS_READ_BYTES);
  } catch {
    // Unknown size: let detection decide.
    return true;
  }
}

/** Extracts normalized tags/artwork for one media URI. Throws on unreadable files. */
export async function readMediaMetadata(
  uri: string,
  useCache = true,
  artworkKey = uri,
): Promise<FetchedTrackMetadata> {
  if (!uri || !(await canRead(uri))) return {};
  return toFetched(await Metadata.read(uri, { ...READ_OPTIONS, useCache }), artworkKey);
}

/**
 * Bounded-concurrency extraction for library scans. Failures are isolated per
 * file: a single unreadable asset must not abort the scan.
 */
export async function readMediaMetadataBatch(
  uris: string[],
  concurrency = 4,
): Promise<Map<string, FetchedTrackMetadata>> {
  const found = new Map<string, FetchedTrackMetadata>();
  if (uris.length === 0) return found;

  const queue = [...uris];
  const workers = Array.from({ length: Math.min(concurrency, uris.length) }, async () => {
    for (let uri = queue.shift(); uri; uri = queue.shift()) {
      try {
        const metadata = await readMediaMetadata(uri);
        if (Object.keys(metadata).length > 0) found.set(uri, metadata);
      } catch (error) {
        console.warn('Media metadata extraction failed', uri, error);
      }
    }
  });

  await Promise.all(workers);
  return found;
}

/** Reads embedded tags for the track-info sheet, preferring a cached local copy. */
export async function fetchTrackMetadata(
  track: Pick<Track, 'id' | 'uri' | 'localUri' | 'title'>,
): Promise<FetchedTrackMetadata> {
  const uri = track.localUri || track.uri;
  // On-demand reads must see tags changed since the last library scan.
  return uri ? readMediaMetadata(uri, false, track.id) : {};
}
