import { THEME_CONFIG } from '@/constants/theme';
import { loadThemePreference, saveThemePreference } from '@/db/theme-preference';
import { useSqlitePreferencePersistence } from '@/hooks/use-sqlite-preference-persistence';
import { useResolvedTheme, useThemeStore, type ThemePreference } from '@/hooks/use-theme-store';

const currentThemePreference = () => useThemeStore.getState().preference;
const defaultThemePreference = () => THEME_CONFIG.settings.defaultTheme;

export function ThemePersistence() {
  const { preference } = useResolvedTheme();
  const hydrate = useThemeStore((s) => s.hydrate);

  useSqlitePreferencePersistence<ThemePreference>({
    load: loadThemePreference,
    save: saveThemePreference,
    value: preference,
    hydrate,
    current: currentThemePreference,
    fallback: defaultThemePreference,
    fallbackOnError: currentThemePreference,
    persist: THEME_CONFIG.settings.persistSelection,
  });

  return null;
}
