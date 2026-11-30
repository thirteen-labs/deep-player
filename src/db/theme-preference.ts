import type { SQLiteDatabase } from 'expo-sqlite';

import { THEME_NAMES, type ThemePreference } from '@/constants/theme';
import { createEnumPreference } from '@/db/create-db-preference';
import { ensureSettingsTable } from '@/db/settings-table';

export const THEME_DB_NAME = 'deep-player.db';

const THEME_KEY = 'theme_preference';

/** Initializes the shared settings table for the SQLiteProvider in the root layout. */
export async function initThemeDb(db: SQLiteDatabase): Promise<void> {
  await ensureSettingsTable(db);
}

const preference = createEnumPreference<ThemePreference>(THEME_KEY, THEME_NAMES);

export const isThemePreference = preference.is;
export const loadThemePreference = preference.load;
export const saveThemePreference = preference.save;
