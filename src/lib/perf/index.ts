/**
 * Tiny, dependency-free performance instrumentation.
 *
 * Everything here is safe to call unconditionally: it logs a single
 * `[perf]` line per event and keeps a bounded ring of records for the debug
 * overlay. It exists so the fixes in `fix-list.md` can be measured on a real
 * device (C2) — without it every "done when" timing check is unverifiable.
 */

export type PerfRecord = {
  name: string;
  ms: number | null;
  unit: 'ms' | 'MB';
  at: number;
};

const MAX_RECORDS = 120;
const PERSIST_EVERY = 10;
const records: PerfRecord[] = [];
const marks = new Map<string, number>();
let persistCounter = 0;
const sessionStart = clock();

const PERF_STORAGE_ID = 'deep-player-perf';
const PERF_RING_KEY = 'perfRing';

type PerfLike = {
  now?: () => number;
  memory?: { usedJSHeapSize?: number };
};

/** `performance.now()` when available, wall clock otherwise (web fallbacks). */
function clock(): number {
  const perf = (globalThis as { performance?: PerfLike }).performance;
  return typeof perf?.now === 'function' ? perf.now() : Date.now();
}

function persistRing(): void {
  try {
    // Lazy require keeps perf importable in non-RN test contexts.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getKeyValueStorage } = require('../storage/mmkv') as {
      getKeyValueStorage: (id: string) => { set: (k: string, v: string) => void };
    };
    getKeyValueStorage(PERF_STORAGE_ID).set(PERF_RING_KEY, JSON.stringify(records));
  } catch {
    // Persistence is best-effort; the in-memory ring still works.
  }
}

function record(name: string, ms: number | null, unit: PerfRecord['unit'] = 'ms'): void {
  const value = ms === null ? null : Math.round(ms * 10) / 10;
  records.push({ name, ms: value, unit, at: Date.now() });
  if (records.length > MAX_RECORDS) records.splice(0, records.length - MAX_RECORDS);
  persistCounter += 1;
  if (persistCounter >= PERSIST_EVERY) {
    persistCounter = 0;
    persistRing();
  }
  // Keep the ring in every build for the debug overlay, but only pay for the
  // bridge log call in development.
  if (__DEV__) {
    console.log(value === null ? `[perf] ${name}: n/a` : `[perf] ${name}: ${value}${unit}`);
  }
}

/** Records a named point in time. Marks are process-local, not persisted. */
export function perfMark(name: string): void {
  marks.set(name, clock());
}

/** Logs a named event with no duration (e.g. a throttled scan). */
export function perfEvent(name: string): void {
  record(name, null);
}

/** Logs the elapsed time from a previous `perfMark`. Returns null if unset. */
export function perfMeasure(name: string, from: string): number | null {
  const start = marks.get(from);
  if (start === undefined) {
    record(name, null);
    return null;
  }
  const ms = clock() - start;
  record(name, ms);
  return ms;
}

/** Logs the whole process lifetime up to now (used for cold startup). */
export function perfSinceSessionStart(name: string): number {
  const ms = clock() - sessionStart;
  record(name, ms);
  return ms;
}

/** Logs the duration of a synchronous computation (e.g. one search pass). */
export function perfTimedSync<T>(name: string, task: () => T): T {
  const start = clock();
  try {
    return task();
  } finally {
    record(name, clock() - start);
  }
}

/** Wraps an async task and logs its duration, including on failure. */
export async function perfTime<T>(name: string, task: () => Promise<T> | T): Promise<T> {
  const start = clock();
  try {
    return await task();
  } finally {
    record(name, clock() - start);
  }
}

/**
 * One memory sample. React Native exposes no JS heap API, so native builds
 * record a marker; browsers/chromium expose `performance.memory` and report a
 * real MB value. Keeping the call site identical on both platforms means a
 * device with a profiling build can fill in the missing number later.
 */
export function perfSampleMemory(label = 'memory'): void {
  const heap = (globalThis as { performance?: PerfLike }).performance?.memory?.usedJSHeapSize;
  record(`${label}:heap`, typeof heap === 'number' ? heap / (1024 * 1024) : null, 'MB');
}

/** Bounded recent records for the debug overlay / diagnostics export. */
export function getPerfRecords(): readonly PerfRecord[] {
  return records;
}

/** Reads the persisted MMKV ring (survives app restarts). */
export function readPersistedPerfRecords(): PerfRecord[] {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getKeyValueStorage } = require('../storage/mmkv') as {
      getKeyValueStorage: (id: string) => { getString: (k: string) => string | null };
    };
    const raw = getKeyValueStorage(PERF_STORAGE_ID).getString(PERF_RING_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PerfRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Exports the current perf ring as a JSON string for device benchmarking. */
export function exportPerfRecords(): string {
  return JSON.stringify(records, null, 2);
}

/** Clears both the in-memory and persisted perf rings. */
export function clearPerfRecords(): void {
  records.splice(0, records.length);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getKeyValueStorage } = require('../storage/mmkv') as {
      getKeyValueStorage: (id: string) => { remove: (k: string) => void };
    };
    getKeyValueStorage(PERF_STORAGE_ID).remove(PERF_RING_KEY);
  } catch {
    // Best-effort.
  }
}
