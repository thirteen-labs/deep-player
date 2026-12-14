import { useEffect, useState } from 'react';

import { isMediaFileMissing } from '../services/media-file.service';
import type { MediaItem } from '../types';

const CHUNK_SIZE = 250;
const EMPTY: Set<string> = new Set();

/**
 * Returns IDs whose local files are unavailable; artwork absence is separate.
 *
 * Existence checks are synchronous native calls, and tab switches remount
 * list screens, so sweeping a whole library in the render pass froze the UI
 * on every tab change. The check now runs in slices after mount (the URI
 * cache makes later sweeps cheap); the returned set only grows as missing
 * files are found, so "no badges yet" briefly means "not checked yet".
 */
export function useMissingMediaIds(items: MediaItem[]): Set<string> {
  const [missing, setMissing] = useState<Set<string>>(EMPTY);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const found = new Set<string>();
    let index = 0;
    let reportedSize = -1;

    const step = () => {
      if (cancelled) return;
      const end = Math.min(items.length, index + CHUNK_SIZE);
      for (; index < end; index += 1) {
        if (isMediaFileMissing(items[index])) found.add(items[index].id);
      }
      const done = index >= items.length;
      // Publish only when the result changed (or at the end) so a library
      // with no missing files re-renders lists once, not once per chunk.
      if (done || found.size !== reportedSize) {
        reportedSize = found.size;
        if (!cancelled) setMissing(found.size === 0 ? EMPTY : new Set(found));
      }
      if (!done) timer = setTimeout(step, 0);
    };

    // Defer past the tab-switch paint so mounting never blocks on native I/O.
    timer = setTimeout(step, 0);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [items]);

  return missing;
}
