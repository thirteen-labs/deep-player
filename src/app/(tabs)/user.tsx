import { HistoryIcon } from '@solar-icons/react-native/linear/history';
import { InfoCircleIcon } from '@solar-icons/react-native/linear/info-circle';
import { LockKeyholeIcon } from '@solar-icons/react-native/linear/lock-keyhole';
import { MusicNoteIcon } from '@solar-icons/react-native/linear/music-note';
import { PaletteIcon } from '@solar-icons/react-native/linear/palette';
import { PlaylistIcon } from '@solar-icons/react-native/linear/playlist';
import { SettingsIcon } from '@solar-icons/react-native/linear/settings';
import { UserRoundedIcon } from '@solar-icons/react-native/linear/user-rounded';
import { VideoLibraryIcon } from '@solar-icons/react-native/linear/video-library';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemeOverrideProvider } from '@/components/theme-override';
import { SettingsLandingRow } from '@/components/settings';
import { ThemedText } from '@/components/themed-text';
import { Screen, ThemedIcon, type AppIcon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { IconSize } from '@/constants/typography';
import { useCapabilityStore } from '@/features/settings/capabilities/capability.registry';
import { useSettingsStore } from '@/features/settings/store/settings.store';
import { categorySummary } from '@/features/settings/ui/category-summary';
import { SETTINGS_CATEGORIES } from '@/features/settings/ui/categories';
import { useTheme } from '@/hooks/use-theme';
import { useWallpaperTheme } from '@/hooks/use-wallpaper-theme';

const QUICK_ACCESS: {
  label: string;
  value: string;
  icon: AppIcon;
  href:
    | '/settings/private-vault'
    | '/settings/video-playlist'
    | '/settings/video-history';
}[] = [
  { label: 'Private Vault', value: 'Private', icon: LockKeyholeIcon, href: '/settings/private-vault' },
  { label: 'Video Playlist', value: 'Saved', icon: PlaylistIcon, href: '/settings/video-playlist' },
  { label: 'Video History', value: 'Recent', icon: HistoryIcon, href: '/settings/video-history' },
];

/** Settings tab: the same cinematic list, without a back button. */
export default function UserScreen() {
  const theme = useTheme();
  const settings = useSettingsStore((s) => s.settings);
  const wallpaperTheme = useWallpaperTheme();
  const privateFoldersSupported = useCapabilityStore((s) => s.capabilities.system.privateFolders);
  const quickAccess = privateFoldersSupported
    ? QUICK_ACCESS
    : QUICK_ACCESS.filter((item) => item.href !== '/settings/private-vault');

  return (
    <ThemeOverrideProvider theme={wallpaperTheme}>
      <Screen
        contentContainerStyle={styles.content}
        header={
          <View style={styles.headerRow}>
            <ThemedText type="title" accessibilityRole="header">
              Settings
            </ThemedText>
            <View style={styles.spacer} />
            <ThemedIcon icon={UserRoundedIcon} size={IconSize.lg} color="tint" />
          </View>
        }>
        <View style={styles.rows}>
          {quickAccess.map((item) => (
            <SettingsLandingRow
              key={item.label}
              title={item.label}
              value={item.value}
              icon={item.icon}
              onPress={() => router.push(item.href)}
            />
          ))}
        </View>

        <View style={styles.groupGap} />

        <View style={styles.rows}>
          <SettingsLandingRow
            title="All settings"
            value={`${SETTINGS_CATEGORIES.length} categories`}
            icon={SettingsIcon}
            onPress={() => router.push('/settings' as never)}
          />
          <SettingsLandingRow
            title="Appearance"
            value={categorySummary('appearance', settings, theme.label)}
            icon={PaletteIcon}
            onPress={() => router.push('/settings/appearance/themes')}
          />
          <SettingsLandingRow
            title="Music"
            value={categorySummary('audio', settings)}
            icon={MusicNoteIcon}
            onPress={() => router.push('/settings/audio' as never)}
          />
          <SettingsLandingRow
            title="Video"
            value={categorySummary('video', settings)}
            icon={VideoLibraryIcon}
            onPress={() => router.push('/settings/video')}
          />
          <SettingsLandingRow
            title="Library & permissions"
            value={categorySummary('folders', settings)}
            icon={SettingsIcon}
            onPress={() => router.push('/settings/legacy/music')}
          />
          <SettingsLandingRow
            title="About & more"
            value={categorySummary('about', settings)}
            icon={InfoCircleIcon}
            onPress={() => router.push('/settings/about-more')}
          />
        </View>
      </Screen>
    </ThemeOverrideProvider>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: 10,
  },
  spacer: {
    flex: 1,
  },
  content: {
    paddingTop: Spacing.five + Spacing.base,
  },
  rows: {
    gap: Spacing.sm,
  },
  groupGap: {
    height: Spacing.md,
  },
});
