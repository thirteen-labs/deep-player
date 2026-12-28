/**
 * Lightweight invalidation bus between SQLite mutations/publishes and paged
 * read caches. Kept dependency free so the DB store can emit without importing
 * the media engine publish helpers.
 */
type InvalidationListener = () => void;

const listeners = new Set<InvalidationListener>();
let epoch = 0;

/** Monotonic counter for snapshot caches; bumps on every invalidation. */
export function getInvalidationEpoch(): number {
  return epoch;
}

/** Notifies paged read caches that indexed data changed. */
export function subscribeInvalidation(listener: InvalidationListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitInvalidation(): void {
  epoch += 1;
  for (const listener of listeners) {
    try {
      listener();
    } catch (error) {
      console.warn('Media invalidation listener failed', error);
    }
  }
}
