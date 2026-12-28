import { emitInvalidation, subscribeInvalidation } from '@/lib/db/invalidation';
import { useDbStore } from '@/lib/db/store';

export const PUBLISH_EVERY_PAGES = 2;
export const PUBLISH_INTERVAL_MS = 1500;
export { subscribeInvalidation };

/** Full store reload (cold start, manual refresh, scan end). */
export async function publishFull(): Promise<void> {
  await useDbStore.getState().load();
}

/** Incremental refresh of only the given track ids (scan publish). */
export async function publishPatch(trackIds: string[]): Promise<void> {
  await useDbStore.getState().patchTracks(trackIds);
  emitInvalidation();
}

/** Incremental removal of pruned ids, without rebuilding the whole store. */
export async function publishRemoved(trackIds: string[]): Promise<void> {
  await useDbStore.getState().patchRemovedTracks(trackIds);
  emitInvalidation();
}

/** Refreshes vault, series folders and link rows after an incremental scan. */
export async function publishDerived(): Promise<void> {
  await useDbStore.getState().refreshDerivedViews();
  emitInvalidation();
}

export function shouldPublish(
  publishDirty: boolean,
  pagesCompleted: number,
  lastPublishedAt: number,
  now: number,
): boolean {
  if (!publishDirty) return false;
  if (pagesCompleted === 1) return true;
  if (pagesCompleted % PUBLISH_EVERY_PAGES === 0) return true;
  if (now - lastPublishedAt >= PUBLISH_INTERVAL_MS) return true;
  return false;
}