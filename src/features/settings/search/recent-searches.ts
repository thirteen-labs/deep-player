/** Offline recent-search history stored in a dedicated MMKV instance. */
import { getKeyValueStorage } from '@/lib/storage/mmkv';

const STORAGE_ID = 'deep-player-settings-search';
const STORAGE_KEY = 'recent';
const MAX_RECENT = 8;

export function getRecentSearches(): string[] {
  try {
    const raw = getKeyValueStorage(STORAGE_ID).getString(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string').slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

export function addRecentSearch(query: string): void {
  const clean = query.trim();
  if (!clean) return;
  const next = [
    clean,
    ...getRecentSearches().filter((item) => item.toLowerCase() !== clean.toLowerCase()),
  ].slice(0, MAX_RECENT);
  try {
    getKeyValueStorage(STORAGE_ID).set(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Recent searches are best-effort only.
  }
}

export function clearRecentSearches(): void {
  try {
    getKeyValueStorage(STORAGE_ID).remove(STORAGE_KEY);
  } catch {
    // ignore
  }
}
