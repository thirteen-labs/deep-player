import type { SQLiteDatabase } from 'expo-sqlite';

import { loadSetting, saveSetting } from '@/db/settings-table';
import { EQUALIZER_BANDS } from '@/stores/equalizer-store';

const KEY = 'equalizer_settings';

export type EqualizerSettings = {
  enabled: boolean;
  presetId: string;
  bands: number[];
  preamp: number;
};

function parse(raw: string): EqualizerSettings | null {
  try {
    const value = JSON.parse(raw) as Partial<EqualizerSettings>;
    const bands = value.bands;
    if (
      typeof value.enabled !== 'boolean' ||
      typeof value.presetId !== 'string' ||
      typeof value.preamp !== 'number' ||
      !Array.isArray(bands) ||
      bands.length !== EQUALIZER_BANDS.length ||
      !bands.every((band) => typeof band === 'number' && Number.isFinite(band))
    ) {
      return null;
    }
    return { enabled: value.enabled, presetId: value.presetId, bands, preamp: value.preamp };
  } catch {
    return null;
  }
}

export async function loadEqualizerSettings(db: SQLiteDatabase): Promise<EqualizerSettings | null> {
  return loadSetting(db, KEY, parse);
}

export async function saveEqualizerSettings(
  db: SQLiteDatabase,
  settings: EqualizerSettings,
): Promise<void> {
  await saveSetting(db, KEY, JSON.stringify(settings));
}
