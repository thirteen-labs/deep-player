import { useCallback, useMemo } from 'react';
import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';

import {
  THEME_CONFIG,
  THEME_NAMES,
  Themes,
  withHighContrast,
  type ThemeName,
  type ThemePalette,
  type ThemePreference,
} from '@/constants/theme';
import { useSettingsStore } from '@/features/settings/store/settings.store';
import type { SettingMode } from '@/features/settings/types/settings.types';
import { createStringSetGuard } from '@/utils/guards';

interface ThemeStore {
  preference: ThemePreference;
  hydrated: boolean;
  setPreference: (preference: ThemePreference) => void;
  hydrate: (preference: ThemePreference) => void;
}

/**
 * Legacy theme preference store. It remains the persistence bridge for the
 * SQLite-backed ThemePersistence component, while the settings store is the
 * source of truth for the resolved app theme.
 */
export const useThemeStore = create<ThemeStore>((set) => ({
  preference: THEME_CONFIG.settings.defaultTheme,
  hydrated: false,
  setPreference: (preference) => set({ preference }),
  hydrate: (preference) => set({ preference, hydrated: true }),
}));

export const isThemePreference = createStringSetGuard<ThemePreference>(THEME_NAMES);

function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
}

/** Resolve the catalog theme, honoring light/dark/system preference. */
export function resolveThemeName(preference: ThemePreference, mode?: SettingMode): ThemeName {
  const selected = isThemePreference(preference) ? preference : THEME_CONFIG.settings.defaultTheme;
  if (!mode || mode === 'system' || Themes[selected]?.mode === mode) return selected;
  return THEME_NAMES.find((name) => Themes[name].mode === mode) ?? selected;
}

function withAccent(theme: ThemePalette, accentColor: unknown): ThemePalette {
  if (!isHexColor(accentColor)) return theme;
  return { ...theme, primary: accentColor, secondary: accentColor, accent: accentColor, tint: accentColor };
}

// The resolved palette is shared by every themed component. Caching it by its
// inputs keeps the object identity stable across renders, so memoized rows do
// not re-render just because `useTheme()` returned a fresh copy.
const themeCache = new Map<string, ThemePalette>();

function resolveTheme(
  preference: ThemePreference,
  mode: SettingMode | undefined,
  accentColor: unknown,
  highContrast: boolean,
): ThemePalette {
  const name = resolveThemeName(preference, mode);
  const accentKey = isHexColor(accentColor) ? accentColor : '';
  const key = `${name}|${accentKey}|${highContrast ? 'hc' : ''}`;
  const cached = themeCache.get(key);
  if (cached) return cached;
  const base = withAccent(Themes[name], accentColor);
  const resolved = highContrast ? withHighContrast(base) : base;
  themeCache.set(key, resolved);
  return resolved;
}

export function useResolvedTheme(): {
  theme: ThemePalette;
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
  hydrated: boolean;
} {
  // One shallow-compared subscription per store instead of one per field.
  const legacy = useThemeStore(
    useShallow((s) => ({ preference: s.preference, hydrated: s.hydrated })),
  );
  const appearance = useSettingsStore(
    useShallow((s) => ({
      hydrated: s.hydrated,
      themeId: s.settings.appearance.themeId,
      mode: s.settings.appearance.mode,
      accentColor: s.settings.appearance.accentColor,
      highContrast: s.settings.accessibility.highContrast,
    })),
  );
  const setLegacyPreference = useThemeStore((s) => s.setPreference);
  const setSetting = useSettingsStore((s) => s.setSetting);

  const preference =
    appearance.hydrated && isThemePreference(appearance.themeId)
      ? appearance.themeId
      : legacy.preference;

  const theme = useMemo(
    () => resolveTheme(preference, appearance.mode, appearance.accentColor, appearance.highContrast),
    [appearance.accentColor, appearance.highContrast, appearance.mode, preference],
  );

  /** Update both stores so every consumer (and SQLite persistence) sees the change. */
  const setPreference = useCallback(
    (next: ThemePreference) => {
      setLegacyPreference(next);
      if (!isThemePreference(next)) return;
      setSetting('appearance.themeId', next);
      setSetting('appearance.mode', Themes[next]?.mode ?? 'system');
    },
    [setLegacyPreference, setSetting],
  );

  return {
    theme,
    preference,
    setPreference,
    hydrated: legacy.hydrated && appearance.hydrated,
  };
}

export { THEME_NAMES, Themes };
export type { ThemeName, ThemePalette, ThemePreference };
