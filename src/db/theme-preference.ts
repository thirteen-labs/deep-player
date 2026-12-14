import { THEME_NAMES, type ThemePreference } from '@/constants/theme';
import { createEnumPreference } from '@/db/create-db-preference';

const THEME_KEY = 'theme_preference';

const preference = createEnumPreference<ThemePreference>(THEME_KEY, THEME_NAMES);

export const loadThemePreference = preference.load;
export const saveThemePreference = preference.save;
