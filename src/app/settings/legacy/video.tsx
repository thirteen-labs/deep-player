import { MagnifierIcon } from '@solar-icons/react-native/linear/magnifier';
import { RefreshIcon } from '@solar-icons/react-native/linear/refresh';
import { StarsIcon } from '@solar-icons/react-native/linear/stars';

import { AppButton, InfoRow, Screen, TopBar } from '@/components/ui';
import { SettingsHeader, SettingsSection } from '@/components/settings';
import { useLibraryScan } from '@/hooks/use-library-scan';
import { useDbStore } from '@/lib/db/store';
import { openSettingsSearch } from '@/features/settings/ui/navigation';

export default function VideoSettingsScreen() {
  const tracks = useDbStore((s) => s.publicTracks);
  const folders = useDbStore((s) => s.folders);
  const { isScanning, scan, refresh } = useLibraryScan();

  const videoCount = tracks.filter((track) => track.mediaType === 'video').length;
  const smartListCount = folders.filter((folder) => folder.smartlistType === 'series').length;

  return (
    <Screen header={<TopBar showBack showSearch onSearchPress={openSettingsSearch} />}>
      <SettingsHeader title="Video settings" subtitle="Library, smart lists and scanning" />

      <SettingsSection title="Video library" description={`${videoCount} videos`}>
        <AppButton
          label={isScanning ? 'Scanning…' : 'Scan videos'}
          icon={MagnifierIcon}
          variant="ghost"
          size="small"
          disabled={isScanning}
          onPress={() => void scan('video')}
        />
        <AppButton
          label="Refresh library"
          icon={RefreshIcon}
          variant="ghost"
          size="small"
          disabled={isScanning}
          onPress={() => void refresh()}
        />
      </SettingsSection>

      <SettingsSection title="Smart lists">
        <InfoRow label="Active smart lists" value={smartListCount} icon={StarsIcon} iconSize={20} />
      </SettingsSection>
    </Screen>
  );
}
