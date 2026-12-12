import { create } from 'zustand';

import { getKeyValueStorage } from '@/lib/storage/mmkv';

const STORAGE_KEY = 'deep-player.search-history.v1';
const HISTORY_LIMIT = 8;

// MMKV is the sync hot cache; web and Expo Go fall back safely inside the helper.
const storage = getKeyValueStorage('search-history');

function readHistory(): string[] {
  const raw = storage.getString(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
      .slice(0, HISTORY_LIMIT);
  } catch {
    return [];
  }
}

type SearchHistoryStore = {
  terms: string[];
  add: (term: string) => void;
  clear: () => void;
};

/** Recent universal-search terms (new-design.md §9 search history). */
export const useSearchHistoryStore = create<SearchHistoryStore>((set, get) => ({
  terms: readHistory(),
  add: (term) => {
    const value = term.trim();
    if (!value) return;
    const next = [
      value,
      ...get().terms.filter((existing) => existing.toLowerCase() !== value.toLowerCase()),
    ].slice(0, HISTORY_LIMIT);
    storage.set(STORAGE_KEY, JSON.stringify(next));
    set({ terms: next });
  },
  clear: () => {
    storage.remove(STORAGE_KEY);
    set({ terms: [] });
  },
}));
