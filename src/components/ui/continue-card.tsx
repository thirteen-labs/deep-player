import { MusicNoteIcon } from '@solar-icons/react-native/linear/music-note';
import { PlayIcon } from '@solar-icons/react-native/linear/play';
import { VideoLibraryIcon } from '@solar-icons/react-native/linear/video-library';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useScreenReaderOptimized } from '@/features/settings/hooks/use-accessibility';
import { useTheme } from '@/hooks/use-theme';
import type { ContinueItem } from '@/utils/continue';
import { formatTime } from '@/utils/format';

import { GlassView } from './glass-view';
import { MediaArtwork } from './media-artwork';
import { PressableScale } from './pressable-scale';
import { ThemedIcon } from './themed-icon';

type ContinueCardProps = {
  item: ContinueItem;
  mediaType: 'music' | 'video';
  onPress: () => void;
};

/** Compact resume card for in-progress media. */
export function ContinueCard({ item, mediaType, onPress }: ContinueCardProps) {
  const theme = useTheme();
  const screenReaderOptimized = useScreenReaderOptimized();
  const isVideo = mediaType === 'video';
  const remaining = item.duration > 0 ? Math.max(0, item.duration - item.position) : 0;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Resume ${item.track.title || 'media'}`}
      accessibilityHint={
        screenReaderOptimized
          ? remaining > 0
            ? `${formatTime(remaining)} remaining`
            : `${formatTime(item.position)} played`
          : undefined
      }
      onPress={onPress}
      style={styles.card}>
      <GlassView style={styles.glass}>
        <View style={styles.artworkWrap}>
          <MediaArtwork
            uri={item.track.artworkUri}
            size={144}
            radius={14}
            fallbackIcon={isVideo ? VideoLibraryIcon : MusicNoteIcon}
          />
          <View style={[styles.playBadge, { backgroundColor: theme.tint }]}>
            <ThemedIcon icon={PlayIcon} size={13} color="background" />
          </View>
        </View>
        <ThemedText type="label" numberOfLines={2} style={styles.title}>
          {item.track.title || 'Untitled'}
        </ThemedText>
        <ThemedText type="bodySmall" themeColor="textSecondary" numberOfLines={1} style={styles.subtitle}>
          {remaining > 0 ? `${formatTime(remaining)} left` : `${formatTime(item.position)} in`}
        </ThemedText>
        <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
          <View
            style={[
              styles.fill,
              { width: `${Math.max(4, item.progress * 100)}%`, backgroundColor: theme.tint },
            ]}
          />
        </View>
      </GlassView>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    minWidth: 160,
    width: 160,
  },
  glass: {
    borderRadius: 18,
    padding: Spacing.two,
    gap: Spacing.one,
  },
  artworkWrap: {
    alignSelf: 'center',
    marginBottom: Spacing.one,
  },
  playBadge: {
    position: 'absolute',
    right: Spacing.two,
    bottom: Spacing.two,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    marginTop: Spacing.half,
  },
  subtitle: {
    marginBottom: Spacing.one,
  },
  track: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 2,
  },
});
