import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import {
  SettingInfo,
  SettingsCardList,
  SettingsHeader,
  SettingsResetDialog,
  SettingsSearchBar,
} from '@/components/settings';
import { Screen, TopBar } from '@/components/ui';
import { QUICK_ACCESS_CARDS, SETTINGS_CATEGORIES } from '@/features/settings/ui/categories';
import { openSettingsSearch } from '@/features/settings/ui/navigation';
import { useSettingsStore } from '@/features/settings/store/settings.store';

/** Settings landing page (spec §3). */
export default function SettingsLandingScreen() {
  const resetAll = useSettingsStore((s) => s.resetAll);
  const [resetVisible, setResetVisible] = useState(false);

  return (
    <Screen
      header={
        <TopBar
          title="Settings"
          showBack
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

      <SettingsCardList title="Quick access" items={QUICK_ACCESS_CARDS} />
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
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
