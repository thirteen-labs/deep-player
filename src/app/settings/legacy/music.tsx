import { router } from 'expo-router';
import { AltArrowRightIcon } from '@solar-icons/react-native/linear/alt-arrow-right';
import { BellIcon } from '@solar-icons/react-native/linear/bell';
import { EyeClosedIcon } from '@solar-icons/react-native/linear/eye-closed';
import { FolderIcon } from '@solar-icons/react-native/linear/folder';
import { MagnifierIcon } from '@solar-icons/react-native/linear/magnifier';
import { RefreshIcon } from '@solar-icons/react-native/linear/refresh';
import { SettingsIcon } from '@solar-icons/react-native/linear/settings';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import {
  AppButton,
  InfoRow,
  PermissionRow,
  Screen,
  ThemedIcon,
  TopBar,
} from '@/components/ui';
import { SettingsHeader, SettingsSection } from '@/components/settings';
import { openSettingsSearch } from '@/features/settings/ui/navigation';
import { IconSize } from '@/constants/typography';
import { Spacing } from '@/constants/theme';
import { useLibraryScan } from '@/hooks/use-library-scan';
import { useSettingsPermissions } from '@/hooks/use-settings-permissions';
import { useDbStore } from '@/lib/db/store';
import { isNotificationSupported } from '@/lib/notifications';
import { openAppSettings } from '@/lib/permissions';

export default function MusicSettingsScreen() {
  const tracks = useDbStore((s) => s.publicTracks);
  const hiddenCount = useDbStore((s) => s.hiddenTracks.length);
  const { isScanning, scan, refresh } = useLibraryScan();
  const {
    mediaPermission,
    notificationPermission,
    pickedFilesCount,
    requestMedia,
    requestNotifications,
    pickFiles,
  } = useSettingsPermissions();

  const musicCount = tracks.filter((track) => track.mediaType !== 'video').length;

  return (
    <Screen header={<TopBar showBack showSearch onSearchPress={openSettingsSearch} />}>
      <SettingsHeader title="Library & permissions" subtitle="Scan media and manage file access" />
      <SettingsSection title="Music library" description={`${musicCount} tracks`}>
        <AppButton
          label={isScanning ? 'Scanning…' : 'Scan media library'}
          icon={MagnifierIcon}
          variant="ghost"
          size="small"
          disabled={isScanning}
          onPress={() => void scan('music')}
        />
        <AppButton
          label="Refresh library"
          icon={RefreshIcon}
          variant="ghost"
          size="small"
          disabled={isScanning}
          onPress={() => void refresh()}
        />
        <InfoRow
          label="Hidden tracks"
          icon={EyeClosedIcon}
          iconSize={20}
          subtitle="Blacklisted tracks kept out of library lists"
          value={
            <View style={styles.value}>
              <ThemedText type="body" themeColor="textSecondary">
                {hiddenCount}
              </ThemedText>
              <ThemedIcon icon={AltArrowRightIcon} size={IconSize.sm} color="textSecondary" />
            </View>
          }
          onPress={() => router.push('/settings/hidden')}
        />
      </SettingsSection>

      <SettingsSection title="Permissions">
        <PermissionRow label="Media library" status={mediaPermission} onRequest={() => void requestMedia()} />
        <PermissionRow
          label="Notifications"
          status={notificationPermission}
          onRequest={() => void requestNotifications()}
          disabled={!isNotificationSupported()}
        />
        <InfoRow
          label="Files"
          icon={FolderIcon}
          iconSize={20}
          value={pickedFilesCount ? `${pickedFilesCount} selected` : undefined}
          valueColor="textSecondary"
        />
        <AppButton
          label="Pick files"
          icon={FolderIcon}
          variant="ghost"
          size="small"
          onPress={() => void pickFiles()}
        />
        <InfoRow label="Background playback" icon={BellIcon} iconSize={20} value="Enabled" valueColor="tint" />
        <AppButton
          label="System settings"
          icon={SettingsIcon}
          variant="ghost"
          size="small"
          onPress={() => void openAppSettings()}
        />
      </SettingsSection>
    </Screen>
  );
}

const styles = StyleSheet.create({
  value: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
});
