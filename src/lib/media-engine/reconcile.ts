import type { ExistingTrackRow } from './discovery';

/**
 * Decides which stored rows should be pruned after a scan. A row is deleted
 * only when the store returned no asset with that id and the id was not read,
 * skipped, or hidden. A cancelled run, an empty store or a failed read never
 * prunes (those guards live in the caller).
 */
export function decidePrune(
  existingById: Map<string, ExistingTrackRow>,
  seenIds: Set<string>,
  skippedIds: Set<string>,
): string[] {
  const missing: string[] = [];
  for (const [id, existing] of existingById) {
    if (seenIds.has(id) || skippedIds.has(id)) continue;
    // Hiding a track is a user decision, not a cache; the row stays.
    if (existing.hidden !== 0) continue;
    missing.push(id);
  }
  return missing;
}
