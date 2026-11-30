import type { PropsWithChildren } from 'react';

import { Screen, TopBar } from '@/components/ui';
import { openSettingsSearch } from '@/features/settings/ui/navigation';

import { SettingsHeader } from './SettingsHeader';

export interface SimpleSettingsScreenProps extends PropsWithChildren {
  title: string;
  subtitle?: string;
  showSearch?: boolean;
  fullWidth?: boolean;
}

/** Screen shell for static settings pages: top bar, heading, and custom content. */
export function SimpleSettingsScreen({
  title,
  subtitle,
  showSearch = true,
  fullWidth,
  children,
}: SimpleSettingsScreenProps) {
  return (
    <Screen
      fullWidth={fullWidth}
      header={
        <TopBar
          title={title}
          showBack
          showSearch={showSearch}
          onSearchPress={showSearch ? openSettingsSearch : undefined}
        />
      }>
      <SettingsHeader title={title} subtitle={subtitle} />
      {children}
    </Screen>
  );
}
