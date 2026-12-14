/** True only when app, system and accessibility settings allow motion animations. */
import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';

import { useSettingsStore } from '../store/settings.store';

// The system reduced-motion value is shared app-wide: a single native
// subscription feeds every consumer instead of one listener (plus one async
// native call) per component instance. List rows render PressableScale and
// MediaArtwork per cell, so per-instance listeners churned constantly while
// scrolling.
let systemReducedMotion = false;
let systemResolved = false;
let systemSubscription: { remove: () => void } | null = null;
const systemListeners = new Set<() => void>();

function notifySystemListeners() {
  systemListeners.forEach((listener) => listener());
}

function setSystemReducedMotion(enabled: boolean) {
  systemResolved = true;
  if (systemReducedMotion === enabled) return;
  systemReducedMotion = enabled;
  notifySystemListeners();
}

function ensureSystemSubscription() {
  if (systemSubscription) return;
  void AccessibilityInfo.isReduceMotionEnabled().then(setSystemReducedMotion);
  systemSubscription = AccessibilityInfo.addEventListener(
    'reduceMotionChanged',
    setSystemReducedMotion,
  );
}

function subscribeToSystem(onStoreChange: () => void) {
  ensureSystemSubscription();
  systemListeners.add(onStoreChange);
  return () => {
    systemListeners.delete(onStoreChange);
  };
}

function getSystemSnapshot(): boolean {
  return systemResolved ? systemReducedMotion : false;
}

export function useMotionEnabled(): boolean {
  const animations = useSettingsStore((s) => s.settings.appearance.animations);
  const reducedMotion = useSettingsStore((s) => s.settings.accessibility.reducedMotion);
  const systemReducedMotionValue = useSyncExternalStore(
    subscribeToSystem,
    getSystemSnapshot,
    getSnapshotFallback,
  );

  return animations === 'full' && !reducedMotion && !systemReducedMotionValue;
}

function getSnapshotFallback(): boolean {
  return false;
}
