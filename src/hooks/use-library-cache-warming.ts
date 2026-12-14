import { useEffect, useRef } from 'react';

import { useSettingsStore } from '@/features/settings/store/settings.store';
import { cacheArtwork, cacheTrack } from '@/lib/library/cache';
import { useDbStore, type Track } from '@/lib/db/store';
import { reportError } from '@/lib/errors';
import { mapLimit } from '@/utils/async';

/** Bounds the "already warmed" set so it cannot grow for a whole session. */
const MAX_WARMED_TRACKS = 500;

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
    // Set iteration order is insertion order, so the first entries are oldest.
    let overflow = processedRef.current.size - MAX_WARMED_TRACKS;
    if (overflow > 0) {
      for (const id of processedRef.current) {
        if (overflow <= 0) break;
        processedRef.current.delete(id);
        overflow -= 1;
      }
    }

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
        } catch (error) {
          // Cache warming is best-effort. A failed download or DB write must
          // never reject the startup queue and take down the app.
          reportError('cache:warm', error);
        }
      },
      () => active,
    ).catch(() => undefined);

    return () => {
      active = false;
    };
  }, [cacheThumbnails, tracks]);
}
