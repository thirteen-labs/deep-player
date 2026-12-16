import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { SectionCard } from '@/components/ui';
import { SimpleSettingsScreen } from '@/components/settings/SimpleSettingsScreen';
import { Spacing } from '@/constants/theme';
import { ClockCircleIcon } from '@solar-icons/react-native/linear/clock-circle';
import { MusicNoteIcon } from '@solar-icons/react-native/linear/music-note';
import { VideoLibraryIcon } from '@solar-icons/react-native/linear/video-library';
import { usePlaytimeStore } from '@/stores/playtime-store';
import { formatDurationMs } from '@/utils/format';

export default function PlaytimeScreen() {
  const musicMs = usePlaytimeStore((s) => s.musicMs);
  const videoMs = usePlaytimeStore((s) => s.videoMs);
  const totalMs = musicMs + videoMs;

  return (
    <SimpleSettingsScreen title="Playtime" subtitle="Real playback time">
      <View style={{ flexDirection: 'row', gap: Spacing.two }}>
        <SectionCard icon={MusicNoteIcon} style={{ flex: 1 }} contentStyle={{ alignItems: 'center', gap: Spacing.xs }}>
          <ThemedText type="title">{formatDurationMs(musicMs) || '0:00'}</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">Music</ThemedText>
        </SectionCard>
        <SectionCard icon={VideoLibraryIcon} style={{ flex: 1 }} contentStyle={{ alignItems: 'center', gap: Spacing.xs }}>
          <ThemedText type="title">{formatDurationMs(videoMs) || '0:00'}</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">Videos</ThemedText>
        </SectionCard>
        <SectionCard icon={ClockCircleIcon} style={{ flex: 1 }} contentStyle={{ alignItems: 'center', gap: Spacing.xs }}>
          <ThemedText type="title">{formatDurationMs(totalMs) || '0:00'}</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">Total</ThemedText>
        </SectionCard>
      </View>
    </SimpleSettingsScreen>
  );
}