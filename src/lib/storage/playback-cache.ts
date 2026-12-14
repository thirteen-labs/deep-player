/**
 * Resume positions are mirrored between SQLite and MMKV.
 *
 * SQLite keeps the structured `playbackState` rows for history and inspection;
 * MMKV keeps a small synchronous copy so the player can resume before the
 * library load finishes. SQLite remains authoritative when its timestamp is
 * newer than the cached entry.
 */
import { getKeyValueStorage } from './mmkv';

export const PLAYBACK_STORAGE_ID = 'deep-player-playback';
const POSITIONS_KEY = 'positions-v1';

export type CachedPlaybackPosition = {
  positionMs: number;
  lastPlayedAt: number;
};
export type PlaybackCache = Record<string, CachedPlaybackPosition>;

/** Hot cache is intentionally small; SQLite keeps the full history. */
export const MAX_CACHED_POSITIONS = 400;

/** Keeps the newest positions, evicting the oldest by playback timestamp. */
function cap(entries: PlaybackCache): PlaybackCache {
  const ids = Object.keys(entries);
  if (ids.length <= MAX_CACHED_POSITIONS) return entries;
  return Object.fromEntries(
    Object.entries(entries)
      .sort((a, b) => b[1].lastPlayedAt - a[1].lastPlayedAt)
      .slice(0, MAX_CACHED_POSITIONS),
  );
}

function storage() {
  return getKeyValueStorage(PLAYBACK_STORAGE_ID);
}

let cached: PlaybackCache | null = null;

function isPosition(value: unknown): value is CachedPlaybackPosition {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Partial<CachedPlaybackPosition>;
  return (
    typeof entry.positionMs === 'number' &&
    Number.isFinite(entry.positionMs) &&
    typeof entry.lastPlayedAt === 'number' &&
    Number.isFinite(entry.lastPlayedAt)
  );
}

export function readPlaybackCache(): PlaybackCache {
  if (cached) return cached;
  try {
    const raw = storage().getString(POSITIONS_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const result: PlaybackCache = {};
        for (const [trackId, value] of Object.entries(parsed)) {
          if (isPosition(value)) result[trackId] = { ...value };
        }
        cached = cap(result);
        return cached;
      }
    }
  } catch {
    // Corrupt cache is treated as empty.
  }
  cached = {};
  return cached;
}

function persist(entries: PlaybackCache): void {
  cached = { ...cap(entries) };
  try {
    storage().set(POSITIONS_KEY, JSON.stringify(cached));
  } catch {
    // Cache failures are non-fatal; SQLite still holds the durable value.
  }
}

/**
 * Replaces the whole cache with a snapshot (used after a SQLite load) and
 * returns the capped set so callers do not keep an unbounded mirror in memory.
 */
export function writePlaybackCache(entries: PlaybackCache): PlaybackCache {
  persist(entries);
  return readPlaybackCache();
}

export function setCachedPosition(trackId: string, positionMs: number, lastPlayedAt: number): void {
  persist({
    ...readPlaybackCache(),
    [trackId]: { positionMs: Math.max(0, positionMs), lastPlayedAt },
  });
}

/** Updates the timestamp without resetting a saved position. */
export function touchCachedPosition(trackId: string, lastPlayedAt: number): void {
  const existing = readPlaybackCache()[trackId];
  setCachedPosition(trackId, existing?.positionMs ?? 0, lastPlayedAt);
}

export function removeCachedPositions(trackIds: readonly string[]): void {
  if (trackIds.length === 0) return;
  const ids = new Set(trackIds);
  const next: PlaybackCache = {};
  for (const [trackId, entry] of Object.entries(readPlaybackCache())) {
    if (!ids.has(trackId)) next[trackId] = entry;
  }
  persist(next);
}

export function clearPlaybackCache(): void {
  persist({});
}
