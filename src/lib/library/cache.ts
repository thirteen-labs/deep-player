import { Directory, File, Paths } from 'expo-file-system';

import type { FolderMediaType, Track } from '@/lib/db/schema';
import { fileSafeTrackId } from '@/lib/library/file-name';

/** Bounds on generated images so one file per item is not kept forever. */
export const MAX_CACHED_IMAGES = 400;

/** Keep video downloads separate from audio so warming covers both libraries. */
const CACHE_DIRS: Record<FolderMediaType, string> = {
  music: 'cached-audio',
  video: 'cached-video',
};

function isNetworkUri(uri: string): boolean {
  return uri.startsWith('http://') || uri.startsWith('https://');
}

/** Deletes the least-recently-modified files until only `maxFiles` remain. */
export async function evictOldestFiles(dir: Directory, maxFiles: number): Promise<void> {
  try {
    if (!dir.exists) return;
    const files = dir.list().filter((entry): entry is File => entry instanceof File);
    if (files.length <= maxFiles) return;
    const timed = await Promise.all(
      files.map(async (file) => {
        let modificationTime = 0;
        try {
          modificationTime = (await file.info()).modificationTime ?? 0;
        } catch {
          // An unreadable stat is treated as oldest; its file is still evictable.
        }
        return { file, modificationTime };
      }),
    );
    timed.sort((a, b) => a.modificationTime - b.modificationTime);
    for (const { file } of timed.slice(0, files.length - maxFiles)) {
      try {
        file.delete();
      } catch {
        // Eviction is best-effort; a locked file simply stays until next time.
      }
    }
  } catch {
    // Cache directories may be unavailable (web / restricted storage).
  }
}

/**
 * Returns the on-device copy of a track's file when it is already cached,
 * downloading it when missing. Returns null when there is nothing to cache
 * (local/platform URIs, or a failed download).
 */
export async function cacheTrack(track: Track): Promise<string | null> {
  if (!isNetworkUri(track.uri)) {
    return track.localUri ?? null;
  }
  try {
    const cacheDir = CACHE_DIRS[track.mediaType];
    if (!cacheDir) return null;
    const dir = new Directory(Paths.document, cacheDir);
    if (!dir.exists) {
      dir.create();
    }
    const target = new File(dir, fileSafeTrackId(track.id));
    if (target.exists) {
      return target.uri;
    }
    const downloaded = await File.downloadFileAsync(track.uri, target);
    return downloaded.uri;
  } catch {
    return null;
  }
}

export async function cacheArtwork(track: Track): Promise<string | null> {
  if (!isNetworkUri(track.artworkUri ?? '')) {
    return null;
  }
  try {
    const dir = new Directory(Paths.document, 'artwork');
    if (!dir.exists) {
      dir.create();
    }
    const target = new File(dir, fileSafeTrackId(track.id));
    if (target.exists) {
      return target.uri;
    }
    const downloaded = await File.downloadFileAsync(track.artworkUri as string, target);
    void evictOldestFiles(dir, MAX_CACHED_IMAGES);
    return downloaded.uri;
  } catch {
    return null;
  }
}
