import type { SQLiteDatabase } from 'expo-sqlite';

import { loadSetting, saveSetting } from '@/db/settings-table';
import { FONT_SCALES, type FontScale } from '@/constants/typography';

const KEY = 'font_size';
const VALID_SCALES = new Set<string>(Object.keys(FONT_SCALES));

export function isFontScale(value: unknown): value is FontScale {
  return typeof value === 'string' && VALID_SCALES.has(value);
}

function parse(raw: string): FontScale | null {
  return isFontScale(raw) ? raw : null;
}

export async function loadFontScale(db: SQLiteDatabase): Promise<FontScale | null> {
  return loadSetting(db, KEY, parse);
}

export async function saveFontScale(db: SQLiteDatabase, value: FontScale): Promise<void> {
  await saveSetting(db, KEY, value);
}
