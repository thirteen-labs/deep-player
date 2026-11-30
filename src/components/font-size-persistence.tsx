import { loadFontScale, saveFontScale } from '@/db/font-size-preference';
import { useSqlitePreferencePersistence } from '@/hooks/use-sqlite-preference-persistence';
import { useFontSizeStore, type FontScale } from '@/stores/font-size-store';

const currentFontScale = () => useFontSizeStore.getState().fontScale;

/** Hydrates and persists the app-wide font size preference. */
export function FontSizePersistence() {
  const fontScale = useFontSizeStore((s) => s.fontScale);
  const hydrate = useFontSizeStore((s) => s.hydrate);

  useSqlitePreferencePersistence<FontScale>({
    load: loadFontScale,
    save: saveFontScale,
    value: fontScale,
    hydrate,
    current: currentFontScale,
  });

  return null;
}
