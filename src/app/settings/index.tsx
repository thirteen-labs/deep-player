import { AltArrowLeftIcon } from '@solar-icons/react-native/linear/alt-arrow-left';
import { MagnifierIcon } from '@solar-icons/react-native/linear/magnifier';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemeOverrideProvider } from '@/components/theme-override';
import { SettingInfo, SettingsLandingRow, SettingsResetDialog } from '@/components/settings';
import { ThemedText } from '@/components/themed-text';
import { IconButton, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { IconSize } from '@/constants/typography';
import { useSettingsStore } from '@/features/settings/store/settings.store';
import { SETTINGS_CATEGORIES } from '@/features/settings/ui/categories';
import { openSettingsSearch } from '@/features/settings/ui/navigation';
import { categorySummary } from '@/features/settings/ui/category-summary';
import { useTheme } from '@/hooks/use-theme';
import { useWallpaperTheme } from '@/hooks/use-wallpaper-theme';

/**
 * Cinematic settings landing: wallpaper canvas, oversized heading and a
 * borderless icon/value row list. Content comes from the settings registry;
 * only the visual pattern is borrowed.
 */
export default function SettingsLandingScreen() {
  const theme = useTheme();
  const settings = useSettingsStore((s) => s.settings);
  const resetAll = useSettingsStore((s) => s.resetAll);
  const [resetVisible, setResetVisible] = useState(false);

  // Scoped to this screen: ScreenBackground paints the palette's backgroundImage
  // token behind the whole page.
  const screenTheme = useWallpaperTheme();

  return (
    <ThemeOverrideProvider theme={screenTheme}>
      <Screen
        contentContainerStyle={styles.content}
        header={
          <View>
            <View style={styles.headerRow}>
              <IconButton
                icon={AltArrowLeftIcon}
                accessibilityLabel="Back"
                size={44}
                iconSize={IconSize.action}
                onPress={() => router.back()}
              />
              <View style={styles.spacer} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Reset all settings"
                onPress={() => setResetVisible(true)}
                style={styles.resetButton}>
                <ThemedText type="metadata" themeColor="textSecondary">
                  Reset all
                </ThemedText>
              </Pressable>
              <IconButton
                icon={MagnifierIcon}
                accessibilityLabel="Search settings"
                size={44}
                iconSize={IconSize.action}
                onPress={openSettingsSearch}
              />
            </View>
            <ThemedText type="title" accessibilityRole="header" style={styles.heading}>
              Settings
            </ThemedText>
          </View>
        }>
        <View style={styles.rows}>
          {SETTINGS_CATEGORIES.map((category) => (
            <SettingsLandingRow
              key={category.id}
              title={category.title}
              value={categorySummary(category.id, settings, theme.label)}
              icon={category.icon}
              onPress={() => router.push(category.route as never)}
            />
          ))}
        </View>

        <SettingInfo
          tone="info"
          message="Changes save automatically. A global reset restores defaults without deleting media files."
        />
      </Screen>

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
    </ThemeOverrideProvider>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: 6,
  },
  spacer: {
    flex: 1,
  },
  resetButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.sm,
  },
  content: {
    paddingTop: Spacing.five + Spacing.base,
  },
  heading: {
    marginTop: Spacing.four,
  },
  rows: {
    gap: Spacing.sm,
  },
});
