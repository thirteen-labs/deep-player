/**
 * File-safe stem derived from a track id. Media-library ids can contain
 * slashes and other characters that are not valid in a file name.
 */
export function fileSafeTrackId(trackId: string): string {
  return trackId.replace(/[^a-zA-Z0-9-_]/g, '_');
}
