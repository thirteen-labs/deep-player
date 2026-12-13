import { router } from 'expo-router';
import { Fragment } from 'react';

import type { SettingsCategoryLink } from '@/features/settings/ui/categories';

import { ThemedIcon } from '@/components/ui/themed-icon';
import { IconSize } from '@/constants/typography';
import { SettingsCategoryCard } from './SettingsCategoryCard';
import { SettingsSection } from './SettingsSection';

export interface SettingsCardListProps {
  title: string;
  items: readonly SettingsCategoryLink[];
}

/** Divider-separated category links, reused by the landing page and category screens. */
export function SettingsCardList({ title, items }: SettingsCardListProps) {
  return (
    <SettingsSection title={title}>
      {items.map((item, index) => (
        <Fragment key={item.route}>
          <SettingsCategoryCard
            title={item.title}
            description={item.description}
            icon={item.icon ? <ThemedIcon icon={item.icon} size={IconSize.md} color="tint" /> : undefined}
            onPress={() => router.push(item.route as never)}
          />
        </Fragment>
      ))}
    </SettingsSection>
  );
}
