import { useMemo, type ReactNode } from 'react';

import { TopBar } from '@/components/ui';
import { Screen } from '@/components/ui/screen';
import { settingsForRoute } from '@/features/settings/search/settings.search';
import { openSettingsSearch } from '@/features/settings/ui/navigation';
import type { SettingsSection } from '@/features/settings/types/settings.types';
import type { SettingsCategoryLink } from '@/features/settings/ui/categories';

import { SettingControlsList } from './SettingControlsList';
import { SettingsCardList } from './SettingsCardList';
import { SettingsHeader } from './SettingsHeader';
import { SettingsResetAction } from './SettingsResetAction';
import { SettingsSection as SettingsSectionGroup } from './SettingsSection';

export interface SettingsCategoryScreenProps {
  title: string;
  description?: string;
  cards: SettingsCategoryLink[];
  /** Enables a category-level reset with confirmation. */
  section?: SettingsSection;
  /** Registry route; settings registered here are rendered inline. */
  route?: string;
  children?: ReactNode;
}

/** Category landing page built from links, optional custom content, and reset. */
export function SettingsCategoryScreen({
  title,
  description,
  cards,
  section,
  route,
  children,
}: SettingsCategoryScreenProps) {
  const entries = useMemo(() => (route ? settingsForRoute(route) : []), [route]);

  return (
    <Screen
      header={<TopBar title={title} showBack showSearch onSearchPress={openSettingsSearch} />}>
      <SettingsHeader
        title={title}
        subtitle={description}
        action={
          section ? <SettingsResetAction title={title} section={section} /> : undefined
        }
      />
      {cards.length ? <SettingsCardList title="Sections" items={cards} /> : null}
      {entries.length ? (
        <SettingsSectionGroup title="General">
          <SettingControlsList entries={entries} />
        </SettingsSectionGroup>
      ) : null}
      {children}
    </Screen>
  );
}
