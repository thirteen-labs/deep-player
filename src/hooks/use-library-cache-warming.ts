import { useEffect, useRef } from 'react';

import { useSettingsStore } from '@/features/settings/store/settings.store';
import { cacheArtwork, cacheTrack } from '@/lib/library/cache';
import { useDbStore, type Track } from '@/lib/db/store';
import { mapLimit } from '@/utils/async';

/**
 * Warms the offline cache in the background for every media type (music and
 * video), once per track id. Bounded concurrency and a cancellation flag
 * prevent repeated download storms when the library store updates (which used
 * to re-trigger the effect).
 */
export function useLibraryCacheWarming(tracks: Track[]) {
  const processedRef = useRef<Set<string>>(new Set());
  const cacheThumbnails = useSettingsStore((s) => s.settings.storage.thumbnailCache);

  useEffect(() => {
    let active = true;

    const pending = tracks.filter((track) => !processedRef.current.has(track.id));
    for (const track of pending) processedRef.current.add(track.id);

    void mapLimit(
      pending,
      3,
      async (track) => {
        if (!active) return;
        try {
          const store = useDbStore.getState();

          if (!track.localUri) {
            const localUri = await cacheTrack(track);
            if (!active) return;
            if (localUri && localUri !== track.localUri) {
              await store.setTrackLocalUri(track.id, localUri);
            }
          }

          if (cacheThumbnails && track.artworkUri && /^https?:\/\//.test(track.artworkUri)) {
            const artworkUri = await cacheArtwork(track);
            if (!active) return;
            if (artworkUri && artworkUri !== track.artworkUri) {
              await useDbStore.getState().setTrackArtworkUri(track.id, artworkUri);
            }
          }
        } catch {
          // Cache warming is best-effort. A failed download or DB write must
          // never reject the startup queue and take down the app.
        }
      },
      () => active,
    ).catch(() => undefined);

    return () => {
      active = false;
    };
  }, [cacheThumbnails, tracks]);
}
