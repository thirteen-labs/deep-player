import { Directory, File, Paths } from 'expo-file-system';

import type { FolderMediaType, Track } from '@/lib/db/schema';
import { fileSafeTrackId } from '@/lib/library/file-name';

/** Keep video downloads separate from audio so warming covers both libraries. */
const CACHE_DIRS: Record<FolderMediaType, string> = {
  music: 'cached-audio',
  video: 'cached-video',
};

function isNetworkUri(uri: string): boolean {
  return uri.startsWith('http://') || uri.startsWith('https://');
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
    return downloaded.uri;
  } catch {
    return null;
  }
}
