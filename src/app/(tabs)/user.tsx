import { router } from 'expo-router';
import { AltArrowRightIcon } from '@solar-icons/react-native/linear/alt-arrow-right';
import { HistoryIcon } from '@solar-icons/react-native/linear/history';
import { InfoCircleIcon } from '@solar-icons/react-native/linear/info-circle';
import { LockKeyholeIcon } from '@solar-icons/react-native/linear/lock-keyhole';
import { MusicNoteIcon } from '@solar-icons/react-native/linear/music-note';
import { PaletteIcon } from '@solar-icons/react-native/linear/palette';
import { PlaylistIcon } from '@solar-icons/react-native/linear/playlist';
import { SettingsIcon } from '@solar-icons/react-native/linear/settings';
import { StarsIcon } from '@solar-icons/react-native/linear/stars';
import { VideoLibraryIcon } from '@solar-icons/react-native/linear/video-library';
import { StyleSheet, View } from 'react-native';

import { SettingsTile } from '@/components/settings/settings-tile';
import {
  InfoRow,
  ProfileTopBar,
  Screen,
  SectionCard,
  ThemedIcon,
  type AppIcon,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { IconSize } from '@/constants/typography';
import { useCapabilityStore } from '@/features/settings/capabilities/capability.registry';

const QUICK_ACCESS: {
  label: string;
  icon: AppIcon;
  href:
    | '/settings/private-vault'
    | '/settings/video-playlist'
    | '/settings/video-history';
}[] = [
  { label: 'Private Vault', icon: LockKeyholeIcon, href: '/settings/private-vault' },
  { label: 'Video Playlist', icon: PlaylistIcon, href: '/settings/video-playlist' },
  { label: 'Video History', icon: HistoryIcon, href: '/settings/video-history' },
];

function Chevron() {
  return <ThemedIcon icon={AltArrowRightIcon} size={IconSize.md} color="textMuted" />;
}

export default function UserScreen() {
  const privateFoldersSupported = useCapabilityStore((s) => s.capabilities.system.privateFolders);
  const quickAccess = privateFoldersSupported
    ? QUICK_ACCESS
    : QUICK_ACCESS.filter((item) => item.href !== '/settings/private-vault');
  const quickAccessRows = [quickAccess.slice(0, 2), quickAccess.slice(2, 4)].filter(
    (row) => row.length > 0,
  );
  return (
    <Screen header={<ProfileTopBar />}>
      <SectionCard
        title="Quick access"
        icon={StarsIcon}
        iconSize={IconSize.md}
        titleVariant="callout"
        headerDivider
        padding={Spacing.three}>
        <View style={styles.grid}>
          {quickAccessRows.map((row, index) => (
            <View
              style={[styles.gridRow, row.length === 1 && styles.singleGridRow]}
              key={index}>
              {row.map((item) => (
                <SettingsTile
                  key={item.label}
                  label={item.label}
                  icon={item.icon}
                  style={row.length === 1 ? styles.singleTile : undefined}
                  onPress={() => router.push(item.href)}
                />
              ))}
            </View>
          ))}
        </View>
      </SectionCard>

      <SectionCard
        title="Preferences"
        icon={SettingsIcon}
        iconSize={IconSize.md}
        titleVariant="callout"
        headerDivider
        gap={Spacing.two + Spacing.one}>
        <InfoRow
          label="All settings"
          icon={SettingsIcon}
          iconSize={IconSize.action}
          value={<Chevron />}
          onPress={() => router.push('/settings' as never)}
        />
        <InfoRow
          label="Appearance"
          icon={PaletteIcon}
          iconSize={IconSize.action}
          value={<Chevron />}
          onPress={() => router.push('/settings/appearance/themes')}
        />
        <InfoRow
          label="Music"
          icon={MusicNoteIcon}
          iconSize={IconSize.action}
          value={<Chevron />}
          onPress={() => router.push('/settings/audio' as never)}
        />
        <InfoRow
          label="Video"
          icon={VideoLibraryIcon}
          iconSize={IconSize.action}
          value={<Chevron />}
          onPress={() => router.push('/settings/video')}
        />
        <InfoRow
          label="Library & permissions"
          icon={SettingsIcon}
          iconSize={IconSize.action}
          value={<Chevron />}
          onPress={() => router.push('/settings/legacy/music')}
        />
        <InfoRow
          label="About & more"
          icon={InfoCircleIcon}
          iconSize={IconSize.action}
          value={<Chevron />}
          onPress={() => router.push('/settings/about-more')}
        />
      </SectionCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: Spacing.two,
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: Spacing.two,
  },
  singleGridRow: {
    justifyContent: 'center',
  },
  singleTile: {
    flex: 0,
    width: '48%',
  },
});
