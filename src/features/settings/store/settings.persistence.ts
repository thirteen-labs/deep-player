/**
 * Storage layer (spec §1 storage split + §7).
 *
 * Settings persistence responsibility: **MMKV** (react-native-mmkv) for app
 * preferences. SQLite (expo-sqlite) remains for structured media data and
 * SecureStore (expo-secure-store) for secrets — those are separate modules and
 * are NOT used for UI preferences here.
 *
 * Requirement: storage error fallback. `getKeyValueStorage` falls back to an
 * in-memory store (and localStorage on web) if MMKV cannot be created or a
 * read/write throws, so persistence never crashes the app.
 */
import { createJSONStorage, type PersistStorage } from 'zustand/middleware';

import { getKeyValueStorage, resetKeyValueStorageCache, type SyncStorage } from '@/lib/storage/mmkv';

export const SETTINGS_STORAGE_ID = 'deep-player-settings';
export const SETTINGS_STORAGE_KEY = 'deep-player-settings-v1';

export type { SyncStorage };

/** A safe, synchronous storage adapter for zustand persist. */
export function getSettingsStorage(): SyncStorage {
  return getKeyValueStorage(SETTINGS_STORAGE_ID);
}

/** Shared zustand `persist` adapter; every envelope keeps its own storage key. */
export function getSettingsJsonStorage<S>(): PersistStorage<S, unknown> | undefined {
  return createJSONStorage<S>(() => getSettingsStorage());
}

/** Reset the cached adapter (tests). */
export function resetSettingsStorageCache(): void {
  resetKeyValueStorageCache(SETTINGS_STORAGE_ID);
}
