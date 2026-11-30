import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useRef } from 'react';

export interface SqlitePreferenceOptions<T> {
  load: (db: SQLiteDatabase) => Promise<T | null>;
  save: (db: SQLiteDatabase, value: T) => Promise<unknown>;
  value: T;
  hydrate: (value: T) => void;
  /** Reads the live store value, used when storage has no saved value. */
  current: () => T;
  /** Applied when storage has no saved value. Defaults to `current`. */
  fallback?: () => T;
  /** Applied when the read throws. Defaults to `fallback` ?? `current`. */
  fallbackOnError?: () => T;
  /** Set false to hydrate from defaults while skipping storage entirely. */
  persist?: boolean;
}

/**
 * Loads a SQLite-backed preference once, then saves subsequent changes.
 * Read and write failures are deliberately non-fatal so preference changes
 * never block the UI.
 */
export function useSqlitePreferencePersistence<T>({
  load,
  save,
  value,
  hydrate,
  current,
  fallback,
  fallbackOnError,
  persist = true,
}: SqlitePreferenceOptions<T>): void {
  const db = useSQLiteContext();
  const loadedRef = useRef(false);
  const savedRef = useRef<T | null>(null);

  useEffect(() => {
    let cancelled = false;
    const fallbackOnLoad = () => fallback?.() ?? current();

    (async () => {
      try {
        const stored = persist ? await load(db) : null;
        if (cancelled) return;
        const next = stored ?? fallbackOnLoad();
        savedRef.current = next;
        hydrate(next);
      } catch {
        if (cancelled) return;
        const next = fallbackOnError?.() ?? fallbackOnLoad();
        savedRef.current = next;
        hydrate(next);
      } finally {
        if (!cancelled) loadedRef.current = true;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [current, db, fallback, fallbackOnError, hydrate, load, persist]);

  useEffect(() => {
    if (!persist || !loadedRef.current || value === savedRef.current) return;
    savedRef.current = value;
    void save(db, value).catch(() => {
      // Persistence failures must not block UI changes.
    });
  }, [db, persist, save, value]);
}
