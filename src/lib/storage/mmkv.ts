/**
 * Shared MMKV accessor.
 *
 * MMKV is the synchronous hot cache for small values (settings, UI
 * preferences, resume positions). SQLite remains the durable, queryable store
 * for structured media data and is mirrored by these cached values.
 *
 * Every instance falls back to web localStorage and then an in-memory store so
 * a missing native module or corrupted storage never crashes the app.
 */
import Constants from 'expo-constants';
import { Platform } from 'react-native';

type MmkvLike = {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
  remove(key: string): boolean | void;
  contains(key: string): boolean;
  clearAll(): void;
};

/** Minimal sync storage compatible with zustand's `createJSONStorage`. */
export interface SyncStorage {
  getItem(name: string): string | null;
  setItem(name: string, value: string): void;
  removeItem(name: string): void;
}

export interface KeyValueStorage extends SyncStorage {
  getString(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
  contains(key: string): boolean;
  clearAll(): void;
}

function createInMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: (name) => map.get(name) ?? null,
    setItem: (name, value) => {
      map.set(name, value);
    },
    removeItem: (name) => {
      map.delete(name);
    },
    getString: (key) => map.get(key) ?? null,
    set: (key, value) => {
      map.set(key, value);
    },
    remove: (key) => {
      map.delete(key);
    },
    contains: (key) => map.has(key),
    clearAll: () => map.clear(),
  };
}

function createWebStorage(): KeyValueStorage | null {
  if (Platform.OS !== 'web') return null;
  try {
    const store = globalThis.localStorage;
    if (!store) return null;
    const probe = '__deep_player_storage_probe__';
    store.setItem(probe, '1');
    store.removeItem(probe);
    return {
      getItem: (name) => {
        try {
          return store.getItem(name);
        } catch {
          return null;
        }
      },
      setItem: (name, value) => {
        try {
          store.setItem(name, value);
        } catch {
          // ignore quota / access errors
        }
      },
      removeItem: (name) => {
        try {
          store.removeItem(name);
        } catch {
          // ignore
        }
      },
      getString: (name) => {
        try {
          return store.getItem(name);
        } catch {
          return null;
        }
      },
      set: (name, value) => {
        try {
          store.setItem(name, value);
        } catch {
          // ignore
        }
      },
      remove: (name) => {
        try {
          store.removeItem(name);
        } catch {
          // ignore
        }
      },
      contains: (name) => {
        try {
          return store.getItem(name) !== null;
        } catch {
          return false;
        }
      },
      clearAll: () => {
        try {
          store.clear();
        } catch {
          // ignore
        }
      },
    };
  } catch {
    return null;
  }
}

function createMmkvStorage(id: string): KeyValueStorage | null {
  // The Nitro native module is not present in Expo Go. Skip the import so the
  // fallback stays quiet here; a development build still uses MMKV.
  if (Constants.expoGoConfig != null) return null;
  try {
    // Lazily require so a missing native module never crashes module init.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createMMKV } = require('react-native-mmkv') as {
      createMMKV: (config?: { id?: string }) => MmkvLike;
    };
    const mmkv = createMMKV({ id });

    // Probe to detect a broken native binding early.
    const probe = `__deep_player_probe_${id}__`;
    mmkv.set(probe, '1');
    mmkv.remove(probe);

    return {
      getItem: (name) => {
        try {
          return mmkv.getString(name) ?? null;
        } catch {
          return null;
        }
      },
      setItem: (name, value) => {
        try {
          mmkv.set(name, value);
        } catch {
          // in-memory state remains source of truth when persistence fails
        }
      },
      removeItem: (name) => {
        try {
          mmkv.remove(name);
        } catch {
          // ignore
        }
      },
      getString: (name) => {
        try {
          return mmkv.getString(name) ?? null;
        } catch {
          return null;
        }
      },
      set: (name, value) => {
        try {
          mmkv.set(name, value);
        } catch {
          // ignore
        }
      },
      remove: (name) => {
        try {
          mmkv.remove(name);
        } catch {
          // ignore
        }
      },
      contains: (name) => {
        try {
          return mmkv.contains(name);
        } catch {
          return false;
        }
      },
      clearAll: () => {
        try {
          mmkv.clearAll();
        } catch {
          // ignore
        }
      },
    };
  } catch {
    return null;
  }
}

const instances = new Map<string, KeyValueStorage>();

/** Returns a cached key/value instance for `id`, with safe fallbacks. */
export function getKeyValueStorage(id: string): KeyValueStorage {
  const existing = instances.get(id);
  if (existing) return existing;

  const storage = createMmkvStorage(id) ?? createWebStorage() ?? createInMemoryStorage();
  instances.set(id, storage);
  return storage;
}

/** Reset cached adapters (tests only). */
export function resetKeyValueStorageCache(id?: string): void {
  if (id) instances.delete(id);
  else instances.clear();
}
