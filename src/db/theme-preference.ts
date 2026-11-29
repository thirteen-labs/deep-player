import type { SQLiteDatabase } from 'expo-sqlite';

import { ensureSettingsTable, loadSetting, saveSetting } from '@/db/settings-table';
import { THEME_NAMES, type ThemePreference } from '@/constants/theme';

export const THEME_DB_NAME = 'deep-player.db';

const THEME_KEY = 'theme_preference';
const VALID_PREFERENCES = new Set<string>(THEME_NAMES);

/** Initializes the shared settings table for the SQLiteProvider in the root layout. */
export async function initThemeDb(db: SQLiteDatabase): Promise<void> {
  await ensureSettingsTable(db);
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && VALID_PREFERENCES.has(value);
}

function parse(raw: string): ThemePreference | null {
  return isThemePreference(raw) ? raw : null;
}

export async function loadThemePreference(db: SQLiteDatabase): Promise<ThemePreference | null> {
  // MMKV answers synchronously; SQLite is read only when the cache is missing.
  return loadSetting(db, THEME_KEY, parse);
}

export async function saveThemePreference(db: SQLiteDatabase, preference: ThemePreference): Promise<void> {
  await saveSetting(db, THEME_KEY, preference);
}
