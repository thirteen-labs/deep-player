import { FONT_SCALES, type FontScale } from '@/constants/typography';
import { createEnumPreference } from '@/db/create-db-preference';

const preference = createEnumPreference<FontScale>('font_size', Object.keys(FONT_SCALES));

export const isFontScale = preference.is;
export const loadFontScale = preference.load;
export const saveFontScale = preference.save;
