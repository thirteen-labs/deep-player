import { LockKeyholeIcon } from '@solar-icons/react-native/linear/lock-keyhole';
import { PaletteIcon } from '@solar-icons/react-native/linear/palette';
import { ServerSquareIcon } from '@solar-icons/react-native/linear/server-square';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import {
  SettingInfo,
  SettingsCardList,
  SettingsHeader,
  SettingsResetDialog,
  SettingsSearchBar,
} from '@/components/settings';
import { SettingsTile } from '@/components/settings/settings-tile';
import { Screen, TopBar, type AppIcon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { SETTINGS_CATEGORIES } from '@/features/settings/ui/categories';
import { openSettingsSearch } from '@/features/settings/ui/navigation';
import { useSettingsStore } from '@/features/settings/store/settings.store';

const QUICK_TILES: { label: string; icon: AppIcon; href: string; accent: 'tint' | 'accent' | 'accentBlue' }[] = [
  { label: 'Appearance', icon: PaletteIcon, href: '/settings/appearance', accent: 'tint' },
  { label: 'Privacy', icon: LockKeyholeIcon, href: '/settings/privacy', accent: 'accent' },
  { label: 'Storage', icon: ServerSquareIcon, href: '/settings/storage', accent: 'accentBlue' },
];

/** Settings landing page (spec §3, new-design.md §14). */
export default function SettingsLandingScreen() {
  const theme = useTheme();
  const resetAll = useSettingsStore((s) => s.resetAll);
  const [resetVisible, setResetVisible] = useState(false);

  return (
          <Screen
      header={
        <TopBar
          showBack
          showLogo={false}
          showSearch
          onSearchPress={openSettingsSearch}
        />
      }>
      <SettingsHeader
        title="Settings"
        subtitle="Deep Player · v1.0 · Personalize your media experience"
        action={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reset all settings"
            onPress={() => setResetVisible(true)}
            style={styles.resetButton}>
            <ThemedText type="label" themeColor="accent">
              Reset all
            </ThemedText>
          </Pressable>
        }
      />

      <SettingsSearchBar onPress={openSettingsSearch} />

      <View style={styles.tileRow}>
        {QUICK_TILES.map((tile) => (
          <SettingsTile
            key={tile.label}
            label={tile.label}
            icon={tile.icon}
            accent={theme[tile.accent]}
            onPress={() => router.push(tile.href as never)}
          />
        ))}
      </View>

      <SettingsCardList title="All settings" items={SETTINGS_CATEGORIES} />

      <SettingInfo
        tone="info"
        message="Changes save automatically. A global reset restores defaults without deleting media files."
      />

      <SettingsResetDialog
        visible={resetVisible}
        title="Reset all settings?"
        message="Every preference returns to its default value. Media files and library data are not deleted."
        confirmLabel="Reset all"
        onCancel={() => setResetVisible(false)}
        onConfirm={() => {
          resetAll();
          setResetVisible(false);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  resetButton: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: Spacing.sm,
  },
});
