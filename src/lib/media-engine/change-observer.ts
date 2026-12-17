import * as MediaLibrary from 'expo-media-library';

import { scanMedia } from '@/lib/library/scan';

let subscription: { remove: () => void } | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Wires `MediaLibrary.addListener` as a change hint. The event is never trusted
 * as a complete change set (Android fires an empty event), so it only schedules
 * a debounced delta reconcile through the shared manager.
 */
export function startChangeObserver(): void {
  if (subscription) return;
  subscription = MediaLibrary.addListener(() => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      void scanMedia('all', { mode: 'delta' }).catch((error) => {
        console.warn('[change-observer] delta scan failed', error);
      });
    }, 5000);
  });
}

export function stopChangeObserver(): void {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  subscription?.remove();
  subscription = null;
}