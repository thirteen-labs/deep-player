import { Directory, File, Paths } from 'expo-file-system';
import { getThumbnailAsync } from 'expo-video-thumbnails';
import { Platform } from 'react-native';

import { useSettingsStore } from '@/features/settings/store/settings.store';
import type { Track } from '@/lib/db/schema';
import { evictOldestFiles, MAX_CACHED_IMAGES } from '@/lib/library/cache';
import { fileSafeTrackId } from '@/lib/library/file-name';
import { mapLimit } from '@/utils/async';

/**
 * Video thumbnails generated during scans. `expo-video-thumbnails` is used
 * because `expo-video`'s newer API only returns in-memory image references,
 * which cannot be persisted as an `artworkUri` in the library database.
 */

/** JPEG compression levels for the Appearance → Folders quality preference. */
const QUALITY: Record<'low' | 'medium' | 'high', number> = {
  low: 0.4,
  medium: 0.7,
  high: 0.9,
};

/** Skip fade-in frames at 0 ms; one second in gives a more useful poster. */
const THUMBNAIL_TIME_MS = 1000;
const THUMBNAIL_CONCURRENCY = 4;

let thumbnailDir: Directory | null = null;

function thumbnailFile(track: Track): File {
  // Creating/stat-ing the directory per video added up on large libraries.
  thumbnailDir ??= new Directory(Paths.document, 'thumbnails');
  if (!thumbnailDir.exists) thumbnailDir.create();
  return new File(thumbnailDir, `${fileSafeTrackId(track.id)}.jpg`);
}

/** Generates a local poster for a video, reusing an existing file when present. */
export async function generateVideoThumbnail(track: Track): Promise<string | null> {
  if (Platform.OS === 'web' || track.mediaType !== 'video' || !track.uri) return null;

  const { folders, storage } = useSettingsStore.getState().settings;
  if (!folders.generateThumbnails || !storage.thumbnailCache) return null;

  const target = thumbnailFile(track);
  if (target.exists) return target.uri;

  try {
    const { uri } = await getThumbnailAsync(track.localUri || track.uri, {
      time: THUMBNAIL_TIME_MS,
      quality: QUALITY[folders.thumbnailQuality] ?? QUALITY.medium,
    });
    if (!uri) return null;
    await new File(uri).copy(target, { overwrite: true });
    // thumbnailFile() has already initialized the directory.
    void evictOldestFiles(thumbnailDir!, MAX_CACHED_IMAGES);
    return target.uri;
  } catch {
    // A single unreadable video must not fail the scan.
    return null;
  }
}

/**
 * Generates thumbnails for videos without embedded artwork. Returns a map of
 * track id → local file URI so callers can merge the results before an upsert.
 */
export async function generateVideoThumbnails(tracks: Track[]): Promise<Map<string, string>> {
  const results = new Map<string, string>();
  const candidates = tracks.filter((track) => track.mediaType === 'video' && !track.artworkUri);

  await mapLimit(candidates, THUMBNAIL_CONCURRENCY, async (track) => {
    const uri = await generateVideoThumbnail(track);
    if (uri) results.set(track.id, uri);
  });

  return results;
}
