/**
 * Shared settings table backed by two stores working together:
 *
 * - MMKV holds the last known value so reads are synchronous on cold start.
 * - SQLite `settings` table is the durable mirror used by backups/inspectors.
 *
 * Writes update MMKV immediately, then persist to SQLite. Reads trust a valid
 * cached value and only fall back to SQLite when the cache is missing or bad.
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import { getKeyValueStorage } from '@/lib/storage/mmkv';

export const PREFERENCE_STORAGE_ID = 'deep-player-preferences';
const KEY_PREFIX = 'pref:';

function storage() {
  return getKeyValueStorage(PREFERENCE_STORAGE_ID);
}

export async function ensureSettingsTable(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(
    `CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );`,
  );
}

export function getCachedSetting(key: string): string | null {
  try {
    return storage().getString(`${KEY_PREFIX}${key}`);
  } catch {
    return null;
  }
}

export function cacheSetting(key: string, value: string): void {
  try {
    storage().set(`${KEY_PREFIX}${key}`, value);
  } catch {
    // Cache failures are non-fatal; SQLite is still written.
  }
}

export function clearCachedSetting(key: string): void {
  try {
    storage().remove(`${KEY_PREFIX}${key}`);
  } catch {
    // ignore
  }
}

export async function readSettingFromDb(db: SQLiteDatabase, key: string): Promise<string | null> {
  await ensureSettingsTable(db);
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  return row?.value ?? null;
}

export async function writeSettingToDb(db: SQLiteDatabase, key: string, value: string): Promise<void> {
  await ensureSettingsTable(db);
  await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, value]);
}

/**
 * Loads and validates a setting. `parse` must return `null` for invalid data so
 * a corrupted MMKV value can be repaired from SQLite.
 */
export async function loadSetting<T>(
  db: SQLiteDatabase,
  key: string,
  parse: (raw: string) => T | null,
): Promise<T | null> {
  const cached = getCachedSetting(key);
  if (cached !== null) {
    const parsed = parse(cached);
    if (parsed !== null) return parsed;
    clearCachedSetting(key);
  }

  const raw = await readSettingFromDb(db, key);
  if (raw === null) return null;
  const parsed = parse(raw);
  if (parsed === null) {
    clearCachedSetting(key);
    return null;
  }
  cacheSetting(key, raw);
  return parsed;
}

/** Mirrors a value to MMKV first, then to SQLite. */
export async function saveSetting(db: SQLiteDatabase, key: string, value: string): Promise<void> {
  cacheSetting(key, value);
  await writeSettingToDb(db, key, value);
}
