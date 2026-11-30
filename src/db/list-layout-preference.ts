import { createEnumPreference } from '@/db/create-db-preference';
import type { ListLayout } from '@/stores/layout-store';

const preference = createEnumPreference<ListLayout>('list_layout', ['flex', 'grid']);

export const isListLayout = preference.is;
export const loadListLayout = preference.load;
export const saveListLayout = preference.save;
