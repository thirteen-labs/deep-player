import { useMemo } from 'react';

import type { ThemePalette } from '@/constants/theme';
import { useSettingsStore } from '@/features/settings/store/settings.store';

import { useTheme } from './use-theme';

/** Active theme with the user's wallpaper applied as the screen background. */
export function useWallpaperTheme(): ThemePalette {
  const theme = useTheme();
  const enabled = useSettingsStore((s) => s.settings.appearance.wallpaperEnabled);
  const uri = useSettingsStore((s) => s.settings.appearance.wallpaperUri);

  return useMemo(
    () => (enabled && uri ? { ...theme, backgroundImage: uri } : theme),
    [theme, enabled, uri],
  );
}
