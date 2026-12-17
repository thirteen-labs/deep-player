import { getKeyValueStorage } from '@/lib/storage/mmkv';
import type { ScanCheckpoint } from './types';

const STORAGE_ID = 'deep-player-scans';
const CHECKPOINT_KEY_PREFIX = 'scanCheckpoint:';

const CHECKPOINT_MAX_AGE_MS = 10 * 60 * 1000;

export function readCheckpoint(key: string): ScanCheckpoint | null {
  try {
    const raw = getKeyValueStorage(STORAGE_ID).getString(`${CHECKPOINT_KEY_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ScanCheckpoint;
    if (!parsed || typeof parsed.runId !== 'string') return null;
    if (!parsed.savedAt || Date.now() - parsed.savedAt > CHECKPOINT_MAX_AGE_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeCheckpoint(key: string, checkpoint: ScanCheckpoint): void {
  try {
    getKeyValueStorage(STORAGE_ID).set(
      `${CHECKPOINT_KEY_PREFIX}${key}`,
      JSON.stringify({ ...checkpoint, savedAt: Date.now() }),
    );
  } catch {
    // Best-effort; a failed write only means no resume next time.
  }
}

export function clearCheckpoint(key: string): void {
  try {
    getKeyValueStorage(STORAGE_ID).remove(`${CHECKPOINT_KEY_PREFIX}${key}`);
  } catch {
    // Best-effort.
  }
}