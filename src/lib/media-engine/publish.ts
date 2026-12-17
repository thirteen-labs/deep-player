import { useDbStore } from '@/lib/db/store';

export const PUBLISH_EVERY_PAGES = 2;
export const PUBLISH_INTERVAL_MS = 1500;

/** Full store reload (cold start, manual refresh, scan end). */
export async function publishFull(): Promise<void> {
  await useDbStore.getState().load();
}

/** Incremental refresh of only the given track ids (scan publish). */
export async function publishPatch(trackIds: string[]): Promise<void> {
  await useDbStore.getState().patchTracks(trackIds);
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