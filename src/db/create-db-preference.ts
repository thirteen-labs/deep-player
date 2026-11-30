import type { SQLiteDatabase } from 'expo-sqlite';

import { loadSetting, saveSetting } from '@/db/settings-table';
import { createStringSetGuard } from '@/utils/guards';

export interface DbPreference<T> {
  is(value: unknown): value is T;
  load(db: SQLiteDatabase): Promise<T | null>;
  save(db: SQLiteDatabase, value: T): Promise<void>;
}

/**
 * Shared load/save shell for a SQLite-backed string preference. The cache is
 * validated before it is trusted and repaired from SQLite when invalid.
 * Keys are persisted, so callers must keep them stable across releases.
 */
export function createEnumPreference<T extends string>(
  key: string,
  values: Iterable<string>,
): DbPreference<T> {
  const is = createStringSetGuard<T>(values);
  return {
    is,
    load: (db) => loadSetting<T>(db, key, (raw) => (is(raw) ? raw : null)),
    save: (db, value) => saveSetting(db, key, value),
  };
}
