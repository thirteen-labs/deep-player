/**
 * Small synchronous snapshot of the player session in MMKV.
 *
 * SQLite owns the media; this only remembers which tracks were queued and the
 * user's playback controls so a killed-and-relaunched app can rebuild the
 * session before the user touches anything.
 */
import type { RepeatMode, ShuffleMode, SleepTimer } from '@/stores/player-store';

import { getKeyValueStorage } from './mmkv';

export type PlayerSession = {
  trackId: string | null;
  queueIds: string[];
  queueIndex: number;
  volume: number;
  speed: number;
  repeatMode: RepeatMode;
  shuffleMode: ShuffleMode;
  sleepTimer: SleepTimer | null;
  savedAt: number;
};

const STORAGE_ID = 'deep-player-session';
const SESSION_KEY = 'session-v1';

function storage() {
  return getKeyValueStorage(STORAGE_ID);
}

function isSession(value: unknown): value is PlayerSession {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<PlayerSession>;
  return (
    (v.trackId === null || typeof v.trackId === 'string') &&
    Array.isArray(v.queueIds) &&
    v.queueIds.every((id) => typeof id === 'string') &&
    typeof v.queueIndex === 'number' &&
    typeof v.volume === 'number' &&
    typeof v.speed === 'number' &&
    (v.repeatMode === 'off' || v.repeatMode === 'one' || v.repeatMode === 'all') &&
    (v.shuffleMode === 'off' || v.shuffleMode === 'on')
  );
}

export function readPlayerSession(): PlayerSession | null {
  try {
    const raw = storage().getString(SESSION_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writePlayerSession(session: PlayerSession): void {
  try {
    storage().set(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Session restore is best-effort; nothing here is authoritative.
  }
}
