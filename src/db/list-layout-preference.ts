import type { SQLiteDatabase } from 'expo-sqlite';

import { loadSetting, saveSetting } from '@/db/settings-table';
import type { ListLayout } from '@/stores/layout-store';

const KEY = 'list_layout';
const VALID_LAYOUTS = new Set<string>(['flex', 'grid']);

export function isListLayout(value: unknown): value is ListLayout {
  return typeof value === 'string' && VALID_LAYOUTS.has(value);
}

function parse(raw: string): ListLayout | null {
  return isListLayout(raw) ? raw : null;
}

export async function loadListLayout(db: SQLiteDatabase): Promise<ListLayout | null> {
  return loadSetting(db, KEY, parse);
}

export async function saveListLayout(db: SQLiteDatabase, value: ListLayout): Promise<void> {
  await saveSetting(db, KEY, value);
}
