import { router } from 'expo-router';
import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';

import type { SettingsCategoryLink } from '@/features/settings/ui/categories';

import { ThemedIcon } from '@/components/ui/themed-icon';
import { Spacing } from '@/constants/theme';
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
      <View style={styles.list}>
        {items.map((item) => (
          <Fragment key={item.route}>
            <SettingsCategoryCard
              title={item.title}
              description={item.description}
              icon={item.icon ? <ThemedIcon icon={item.icon} size={IconSize.md} color="tint" /> : undefined}
              onPress={() => router.push(item.route as never)}
            />
          </Fragment>
        ))}
      </View>
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.xs,
  },
});