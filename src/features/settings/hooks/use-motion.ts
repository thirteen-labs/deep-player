/** True only when app, system and accessibility settings allow motion animations. */
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import { useSettingsStore } from '../store/settings.store';

export function useMotionEnabled(): boolean {
  const animations = useSettingsStore((s) => s.settings.appearance.animations);
  const reducedMotion = useSettingsStore((s) => s.settings.accessibility.reducedMotion);
  const [systemReducedMotion, setSystemReducedMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setSystemReducedMotion(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystemReducedMotion);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return animations === 'full' && !reducedMotion && !systemReducedMotion;
}
