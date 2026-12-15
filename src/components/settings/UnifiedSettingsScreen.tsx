import { AltArrowLeftIcon } from '@solar-icons/react-native/linear/alt-arrow-left';
import { MagnifierIcon } from '@solar-icons/react-native/linear/magnifier';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { IconButton, Screen } from '@/components/ui';
import { ThemeOverrideProvider } from '@/components/theme-override';
import { Spacing } from '@/constants/theme';
import { IconSize } from '@/constants/typography';
import { useCapabilityStore } from '@/features/settings/capabilities/capability.registry';
import {
  SETTINGS_GROUPS,
  SETTINGS_SHORTCUTS,
} from '@/features/settings/ui/unified-settings';
import { openSettingsSearch } from '@/features/settings/ui/navigation';
import { useSettingsStore } from '@/features/settings/store/settings.store';
import { useWallpaperTheme } from '@/hooks/use-wallpaper-theme';

import { SettingsLandingRow } from './SettingsLandingRow';
import { SettingsResetAction } from './SettingsResetAction';
import { SettingsSearchBar } from './SettingsSearchBar';
import { SettingsSection } from './SettingsSection';

const GLOBAL_RESET_MESSAGE =
  'Every preference returns to its default value. Media files and library data are not deleted.';

export interface UnifiedSettingsScreenProps {
  /** Hide the back button when this screen is the root of a tab. */
  showBack?: boolean;
}

/**
 * Settings landing page. Each group opens its own route, and the extra section
 * keeps the dedicated tools that need their own interaction model.
 */
export function UnifiedSettingsScreen({ showBack = true }: UnifiedSettingsScreenProps) {
  const wallpaperTheme = useWallpaperTheme();
  const resetAll = useSettingsStore((s) => s.resetAll);
  const privateFoldersSupported = useCapabilityStore(
    (s) => s.capabilities.system.privateFolders,
  );

  const shortcuts = useMemo(
    () =>
      SETTINGS_SHORTCUTS.filter(
        (item) => !item.requiresPrivateFolders || privateFoldersSupported,
      ),
    [privateFoldersSupported],
  );

  const header = (
    <View>
      <View style={styles.headerRow}>
        {showBack ? (
          <IconButton
            icon={AltArrowLeftIcon}
            accessibilityLabel="Back"
            size={44}
            iconSize={IconSize.action}
            onPress={() => router.back()}
          />
        ) : null}
        <View style={styles.spacer} />
        <SettingsResetAction
          title="all settings"
          label="Reset all"
          confirmLabel="Reset all"
          message={GLOBAL_RESET_MESSAGE}
          onReset={resetAll}
        />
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
      <ThemedText type="caption" themeColor="textSecondary" style={styles.subtitle}>
        Pick a section to open its settings.
      </ThemedText>
    </View>
  );

  return (
    <ThemeOverrideProvider theme={wallpaperTheme}>
      <Screen header={header} contentContainerStyle={styles.content}>
        <SettingsSearchBar onPress={openSettingsSearch} />

        <SettingsSection title="Settings">
          <View style={styles.shortcuts}>
            {SETTINGS_GROUPS.map((group) => (
              <SettingsLandingRow
                key={group.id}
                title={group.title}
                value={group.description}
                icon={group.icon}
                onPress={() => router.push(group.route as never)}
              />
            ))}
          </View>
        </SettingsSection>

        <SettingsSection
          title="Extra settings"
          description="Dedicated tools and library screens">
          <View style={styles.shortcuts}>
            {shortcuts.map((item) => (
              <SettingsLandingRow
                key={item.route}
                title={item.title}
                value={item.description}
                icon={item.icon}
                onPress={() => router.push(item.route as never)}
              />
            ))}
          </View>
        </SettingsSection>
      </Screen>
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
  content: {
    paddingTop: Spacing.five + Spacing.base,
  },
  heading: {
    marginTop: Spacing.four,
  },
  subtitle: {
    marginTop: Spacing.xs,
  },
  shortcuts: {
    gap: Spacing.xs,
    paddingHorizontal: Spacing.base,
  },
});
