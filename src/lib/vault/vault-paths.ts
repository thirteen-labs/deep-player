import type { Track } from '@/lib/db/schema';

export type EligibleVaultFolder = {
  folderKey: string;
  name: string;
  count: number;
};

function decodeSegment(value: string): string | null {
  try {
    const decoded = decodeURIComponent(value);
    return decoded.includes('/') || decoded.includes('\\') ? null : decoded;
  } catch {
    return value;
  }
}

/**
 * Derive a comparable folder key from a track URI.
 * Rejects root paths, opaque URIs such as content://, and encoded separators.
 */
export function folderKeyFromUri(uri: string | null | undefined): string | null {
  if (!uri) return null;
  const clean = uri.split(/[?#]/, 1)[0] ?? '';
  let path = clean;
  if (/^file:\/\//i.test(path)) path = path.slice(7);
  else if (/^file:/i.test(path)) path = path.slice(5);
  else if (/^[a-z][a-z\d+.-]*:/i.test(path)) return null;

  const segments: string[] = [];
  for (const raw of path.split(/[\\/]+/)) {
    if (!raw) continue;
    const decoded = decodeSegment(raw);
    if (decoded === null) return null;
    segments.push(decoded);
  }
  if (segments.length < 2) return null;
  return segments.slice(0, -1).join('/');
}

/** True when a folder path is the vault folder itself or one of its children. */
export function isPathAtOrBelow(path: string, folderKey: string): boolean {
  if (!folderKey) return false;
  return path === folderKey || path.startsWith(`${folderKey}/`);
}

/** Display name derived from a folder key at render time. */
export function folderNameFromKey(folderKey: string): string {
  return folderKey.split('/').filter(Boolean).at(-1) ?? folderKey;
}

/** Folders a user may add, with counts from non hidden tracks at or below each folder. */
export function listEligibleFolders(
  tracks: Track[],
  vaultKeys: string[],
): EligibleVaultFolder[] {
  const directCounts = new Map<string, number>();
  for (const track of tracks) {
    if (track.hidden) continue;
    const key = folderKeyFromUri(track.uri);
    if (!key || vaultKeys.some((v) => isPathAtOrBelow(key, v))) continue;
    directCounts.set(key, (directCounts.get(key) ?? 0) + 1);
  }
  return [...directCounts.keys()]
    .map((folderKey) => ({
      folderKey,
      name: folderNameFromKey(folderKey),
      count: [...directCounts.entries()].reduce(
        (sum, [key, count]) => (isPathAtOrBelow(key, folderKey) ? sum + count : sum),
        0,
      ),
    }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.folderKey.localeCompare(b.folderKey));
}

export function publicTracksFrom(tracks: Track[], vaultKeys: string[]): Track[] {
  if (vaultKeys.length === 0) return tracks;
  return tracks.filter((track) => {
    const key = folderKeyFromUri(track.uri);
    return key === null || !vaultKeys.some((vault) => isPathAtOrBelow(key, vault));
  });
}

export function vaultTracksFrom(tracks: Track[], vaultKeys: string[]): Track[] {
  if (vaultKeys.length === 0) return [];
  return tracks.filter((track) => {
    const key = folderKeyFromUri(track.uri);
    return key !== null && vaultKeys.some((vault) => isPathAtOrBelow(key, vault));
  });
}

/** Folder keys still present in SQLite, including folders whose tracks are hidden. */
export function existingFolderKeys(uris: string[]): Set<string> {
  const keys = new Set<string>();
  for (const uri of uris) {
    const key = folderKeyFromUri(uri);
    if (key) keys.add(key);
  }
  return keys;
}

/** Keep a vault entry only while at least one track still lives at or below its path. */
export function staleVaultKeys(vaultKeys: string[], knownKeys: Set<string>): string[] {
  return vaultKeys.filter(
    (key) => ![...knownKeys].some((known) => isPathAtOrBelow(known, key)),
  );
}
