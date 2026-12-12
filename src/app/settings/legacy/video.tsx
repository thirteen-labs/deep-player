import { MagnifierIcon } from '@solar-icons/react-native/linear/magnifier';
import { RefreshIcon } from '@solar-icons/react-native/linear/refresh';
import { StarsIcon } from '@solar-icons/react-native/linear/stars';
import { VideoLibraryIcon } from '@solar-icons/react-native/linear/video-library';

import { AppButton, InfoRow, Screen, SectionCard, TopBar } from '@/components/ui';
import { useLibraryScan } from '@/hooks/use-library-scan';
import { useDbStore } from '@/lib/db/store';

export default function VideoSettingsScreen() {
  const tracks = useDbStore((s) => s.publicTracks);
  const folders = useDbStore((s) => s.folders);
  const { isScanning, scan, refresh } = useLibraryScan();

  const videoCount = tracks.filter((track) => track.mediaType === 'video').length;
  const smartListCount = folders.filter((folder) => folder.smartlistType === 'series').length;

  return (
    <Screen header={<TopBar title="Video settings" showBack />}>
      <SectionCard title="Video library" subtitle={`${videoCount} videos`} icon={VideoLibraryIcon} iconSize={18}>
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
      </SectionCard>

      <SectionCard title="Smart lists" icon={StarsIcon} iconSize={18}>
        <InfoRow label="Active smart lists" value={smartListCount} icon={StarsIcon} iconSize={20} />
      </SectionCard>
    </Screen>
  );
}
