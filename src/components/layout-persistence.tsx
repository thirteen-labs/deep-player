import { loadListLayout, saveListLayout } from '@/db/list-layout-preference';
import { useSqlitePreferencePersistence } from '@/hooks/use-sqlite-preference-persistence';
import { useLayoutStore, type ListLayout } from '@/stores/layout-store';

const currentListLayout = () => useLayoutStore.getState().listLayout;

/** Hydrates and persists the list layout preference. */
export function LayoutPersistence() {
  const listLayout = useLayoutStore((s) => s.listLayout);
  const hydrate = useLayoutStore((s) => s.hydrate);

  useSqlitePreferencePersistence<ListLayout>({
    load: loadListLayout,
    save: saveListLayout,
    value: listLayout,
    hydrate,
    current: currentListLayout,
  });

  return null;
}
