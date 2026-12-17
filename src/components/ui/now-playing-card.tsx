import { AltArrowUpIcon } from '@solar-icons/react-native/linear/alt-arrow-up';
import { PauseIcon } from '@solar-icons/react-native/linear/pause';
import { PlayIcon } from '@solar-icons/react-native/linear/play';
import { SkipNextIcon } from '@solar-icons/react-native/linear/skip-next';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemeOverrideProvider } from '@/components/theme-override';
import { ThemedText } from '@/components/themed-text';
import { MiniPlayerHeight, Spacing } from '@/constants/theme';
import { useSettingsStore } from '@/features/settings/store/settings.store';
import { useArtworkPalette } from '@/hooks/use-artwork-palette';
import { useTheme } from '@/hooks/use-theme';
import { usePlayerStore } from '@/stores/player-store';
import { formatTime } from '@/utils/format';

import { IconButton } from './icon-button';
import { MediaArtwork } from './media-artwork';
import { PressableScale } from './pressable-scale';
import { ThemedIcon } from './themed-icon';

/**
 * Compact now-playing bar (new-design.md §12): 64dp tall, 44dp artwork,
 * 13dp title / 11dp artist, 28dp play-pause. Sits above the floating
 * navigation; tapping opens the full-screen player. The bar itself has no
 * background so the screen underneath shows through.
 */
export function NowPlayingCard() {
  const track = usePlayerStore((s) => s.track);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const next = usePlayerStore((s) => s.next);
  const theme = useTheme();
  const showArtwork = useSettingsStore((s) => s.settings.player.showArtwork);
  const artworkPalette = useArtworkPalette(showArtwork ? track?.artworkUri : null);
  const cardTheme = artworkPalette ?? theme;

  if (!track) return null;

  return (
    <ThemeOverrideProvider theme={cardTheme}>
      <View style={styles.card}>
        <View style={styles.row}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Open full player"
            onPress={() => router.push('/player')}
            style={styles.info}
          >
            <MediaArtwork
              uri={showArtwork ? track.artworkUri : null}
              size={44}
              radius={10}
              shape="player"
            />
            <View style={styles.copy}>
              <ThemedText type="footnote" numberOfLines={1}>
                {track.title || track.uri}
              </ThemedText>
              <ThemedText type="navLabel" themeColor="textSecondary" numberOfLines={1}>
                {track.artist || 'Unknown artist'}
              </ThemedText>
            </View>
            <ThemedIcon icon={AltArrowUpIcon} size={18} color={cardTheme.textSecondary} />
          </PressableScale>
          <IconButton
            icon={isPlaying ? PauseIcon : PlayIcon}
            accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            variant="secondary"
            size={44}
            iconSize={24}
            onPress={togglePlay}
          />
          <IconButton
            icon={SkipNextIcon}
            accessibilityLabel="Next track"
            size={44}
            iconSize={20}
            onPress={next}
          />
        </View>
        <NowPlayingProgress
          trackColor={cardTheme.backgroundSelected}
          fillColor={cardTheme.tint}
        />
      </View>
    </ThemeOverrideProvider>
  );
}

/**
 * Playback progress bar. It owns the currentTime/duration subscriptions so the
 * 4-per-second ticks re-render this bar only, not the whole card.
 */
function NowPlayingProgress({ trackColor, fillColor }: { trackColor: string; fillColor: string }) {
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const progress = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Playback progress"
      accessibilityValue={{
        min: 0,
        max: Math.round(duration),
        now: Math.round(currentTime),
        text: `${formatTime(currentTime)} of ${formatTime(duration)}`,
      }}
      style={[styles.progressTrack, { backgroundColor: trackColor }]}>
      <View
        style={[styles.progressFill, { width: `${progress * 100}%`, backgroundColor: fillColor }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: MiniPlayerHeight,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 18,
    gap: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 44,
  },
  info: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minWidth: 0,
  },
  copy: {
    flex: 1,
    gap: Spacing.half,
  },
  progressTrack: {
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
});
