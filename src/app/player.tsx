import { AltArrowDownIcon } from '@solar-icons/react-native/linear/alt-arrow-down';
import { AltArrowUpIcon } from '@solar-icons/react-native/linear/alt-arrow-up';
import { CloseIcon } from '@solar-icons/react-native/linear/close';
import { HeartIcon } from '@solar-icons/react-native/linear/heart';
import { MenuDotsIcon } from '@solar-icons/react-native/linear/menu-dots';
import { MusicNoteIcon } from '@solar-icons/react-native/linear/music-note';
import { PauseIcon } from '@solar-icons/react-native/linear/pause';
import { PlayIcon } from '@solar-icons/react-native/linear/play';
import { PlaylistIcon } from '@solar-icons/react-native/linear/playlist';
import { RepeatIcon } from '@solar-icons/react-native/linear/repeat';
import { RepeatOneIcon } from '@solar-icons/react-native/linear/repeat-one';
import { ShuffleIcon } from '@solar-icons/react-native/linear/shuffle';
import { SkipNextIcon } from '@solar-icons/react-native/linear/skip-next';
import { SkipPreviousIcon } from '@solar-icons/react-native/linear/skip-previous';
import { TrashBin2Icon } from '@solar-icons/react-native/linear/trash-bin-2';
import { VolumeCrossIcon } from '@solar-icons/react-native/linear/volume-cross';
import { VolumeLoudIcon } from '@solar-icons/react-native/linear/volume-loud';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenBackground } from '@/components/screen-background';
import { ThemeOverrideProvider } from '@/components/theme-override';
import { TrackSheetHost } from '@/components/track-sheet-host';
import { ThemedText } from '@/components/themed-text';
import {
  AppButton,
  EmptyState,
  IconButton,
  MediaArtwork,
  PressableScale,
  Scrubber,
  SegmentedControl,
  ThemedIcon,
  VolumeSlider,
} from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { IconSize, Radius } from '@/constants/typography';
import { useArtworkPalette } from '@/hooks/use-artwork-palette';
import { useMediaShortcuts } from '@/hooks/use-media-shortcuts';
import { useTheme } from '@/hooks/use-theme';
import { useDbStore } from '@/lib/db/store';
import { useSettingsStore } from '@/features/settings/store/settings.store';
import { useFontScale } from '@/stores/font-size-store';
import { PLAYBACK_SPEEDS, usePlayerStore } from '@/stores/player-store';
import { openTrackSheet, useTrackSheetStore } from '@/stores/track-sheet-store';
import { withAlpha } from '@/utils/color';

/**
 * Scrubber with the playback-time subscription kept local, so status ticks
 * re-render only the progress bar instead of the whole player screen.
 */
function PlayerScrubber() {
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const seekTo = usePlayerStore((s) => s.seekTo);

  return <Scrubber currentTime={currentTime} duration={duration} onSeek={seekTo} />;
}

/** Full-screen audio player: artwork, transport, queue and player options. */
export default function AudioPlayerScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const fontScale = useFontScale();
  const queueLines = fontScale === 'large' || fontScale === 'xlarge' ? 2 : 1;
  const [showQueue, setShowQueue] = useState(false);
  const showArtwork = useSettingsStore((s) => s.settings.player.showArtwork);

  const track = usePlayerStore((s) => s.track);
  const artworkPalette = useArtworkPalette(showArtwork ? track?.artworkUri : null);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isBuffering = usePlayerStore((s) => s.isBuffering);
  const volume = usePlayerStore((s) => s.volume);
  const isMuted = usePlayerStore((s) => s.isMuted);
  const speed = usePlayerStore((s) => s.speed);
  const repeatMode = usePlayerStore((s) => s.repeatMode);
  const shuffleMode = usePlayerStore((s) => s.shuffleMode);
  const queue = usePlayerStore((s) => s.queue);
  const queueIndex = usePlayerStore((s) => s.queueIndex);
  const playbackError = usePlayerStore((s) => s.playbackError);
  const clearPlaybackError = usePlayerStore((s) => s.clearPlaybackError);

  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const seekBy = usePlayerStore((s) => s.seekBy);
  const next = usePlayerStore((s) => s.next);
  const previous = usePlayerStore((s) => s.previous);
  const playAt = usePlayerStore((s) => s.playAt);
  const setVolume = usePlayerStore((s) => s.setVolume);
  const toggleMute = usePlayerStore((s) => s.toggleMute);
  const setSpeed = usePlayerStore((s) => s.setSpeed);
  const cycleSpeed = usePlayerStore((s) => s.cycleSpeed);
  const toggleRepeat = usePlayerStore((s) => s.toggleRepeat);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const moveQueueItem = usePlayerStore((s) => s.moveQueueItem);
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue);

  const toggleFavorite = useDbStore((s) => s.toggleFavorite);
  const setSheetHost = useTrackSheetStore((s) => s.setHost);
  const closeTrackSheet = useTrackSheetStore((s) => s.close);

  // iOS modals sit above the root overlay layer, so the player owns its sheet.
  useEffect(() => {
    setSheetHost('player');
    return () => {
      closeTrackSheet();
      setSheetHost('root');
    };
  }, [setSheetHost, closeTrackSheet]);

  const shortcuts = useMemo(
    () => ({
      togglePlay,
      seekBy,
      next,
      previous,
      adjustVolume: (delta: number) => setVolume(volume + delta),
      toggleMute,
      cycleSpeed,
      close: () => router.back(),
    }),
    [togglePlay, seekBy, next, previous, setVolume, volume, toggleMute, cycleSpeed],
  );
  useMediaShortcuts(shortcuts);

  // Spec artwork (new-design.md §10): 80–88% of screen width, max 360dp.
  const artworkSize = Math.min(360, Math.round(width * 0.86));
  const playerTheme = artworkPalette ?? theme;
  const RepeatModeIcon = repeatMode === 'one' ? RepeatOneIcon : RepeatIcon;

  if (!track) {
    return (
      <ThemeOverrideProvider theme={playerTheme}>
        <ScreenBackground>
          <ScrollView
            contentInsetAdjustmentBehavior="automatic"
            contentContainerStyle={[styles.empty, { paddingTop: insets.top + Spacing.xl }]}
          >
            <EmptyState
              icon={MusicNoteIcon}
              message="Nothing playing"
              description="Open the music library to pick a track and it will show up here."
            />
            <AppButton label="Browse music" icon={MusicNoteIcon} onPress={() => router.push('/music')} />
          </ScrollView>
        </ScreenBackground>
        <TrackSheetHost owner="player" />
      </ThemeOverrideProvider>
    );
  }

  return (
    <ThemeOverrideProvider theme={playerTheme}>
      <ScreenBackground
        backdropBlur={artworkPalette ? 36 : 0}
        gradientColors={[
          playerTheme.playerGradientTop,
          playerTheme.playerGradientMid,
          playerTheme.playerGradientBottom,
        ]}>
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.xl }]}
        >
          <View style={styles.header}>
            <IconButton
              icon={AltArrowDownIcon}
              accessibilityLabel="Close player"
              onPress={() => router.back()}
            />
            <View style={styles.headerCopy}>
              <ThemedText type="eyebrow" themeColor="textSecondary">
                NOW PLAYING
              </ThemedText>
              <ThemedText type="bodySmall" themeColor="textSecondary" numberOfLines={1}>
                {track.album || 'Deep Player'}
              </ThemedText>
            </View>
            <IconButton
              icon={PlaylistIcon}
              accessibilityLabel={showQueue ? 'Hide queue' : 'Show queue'}
              active={showQueue}
              onPress={() => setShowQueue((visible) => !visible)}
            />
            <IconButton
              icon={MenuDotsIcon}
              accessibilityLabel="Track options"
              onPress={() => openTrackSheet(track)}
            />
          </View>

          <View style={styles.hero}>
            <MediaArtwork
              uri={showArtwork ? track.artworkUri : null}
              size={artworkSize}
              radius={Radius.cardLarge}
              shape="player"
              style={[
                styles.artwork,
                { boxShadow: `0 18px 45px ${withAlpha(playerTheme.text, 0.22)}` },
              ]}
            />
            <View style={styles.trackInfo}>
              <View style={styles.trackCopy}>
                <ThemedText type="subtitle" numberOfLines={2} selectable style={styles.centeredText}>
                  {track.title || track.uri}
                </ThemedText>
                <ThemedText type="bodySmall" themeColor="textSecondary" numberOfLines={1} selectable style={styles.centeredText}>
                  {track.artist || 'Unknown artist'}
                </ThemedText>
              </View>
              <IconButton
                icon={HeartIcon}
                accessibilityLabel={track.favorite ? 'Remove from favorites' : 'Add to favorites'}
                active={track.favorite}
                onPress={() => toggleFavorite(track.id)}
              />
            </View>
          </View>

          <PlayerScrubber />
          {isBuffering ? (
            <ThemedText
              type="caption"
              themeColor="textSecondary"
              accessibilityLiveRegion="polite"
              style={styles.bufferingLabel}>
              Buffering…
            </ThemedText>
          ) : null}

          {playbackError ? (
            <View
              style={[
                styles.errorCard,
                { backgroundColor: withAlpha(playerTheme.backgroundElement, 0.92), borderColor: playerTheme.border },
              ]}>
              <View accessible accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.errorCopy}>
                <ThemedText type="label">Playback issue</ThemedText>
                <ThemedText type="bodySmall" themeColor="textSecondary">
                  {playbackError}
                </ThemedText>
              </View>
              <AppButton label="Dismiss" variant="secondary" onPress={clearPlaybackError} />
              <AppButton
                label="Try again"
                onPress={() => {
                  clearPlaybackError();
                  if (track) usePlayerStore.getState().play(track);
                }}
              />
            </View>
          ) : null}

          <View style={styles.transport}>
            <IconButton
              icon={ShuffleIcon}
              accessibilityLabel="Shuffle"
              iconSize={22}
              active={shuffleMode === 'on'}
              onPress={toggleShuffle}
            />
            <IconButton
              icon={SkipPreviousIcon}
              accessibilityLabel="Previous track"
              size={54}
              iconSize={IconSize.xl}
              onPress={previous}
            />
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
              accessibilityState={{ busy: isBuffering }}
              onPress={togglePlay}
              style={styles.playButton}>
              <LinearGradient
                colors={[playerTheme.gradientPrimaryStart, playerTheme.gradientPrimaryEnd]}
                start={{ x: 0, y: 0.25 }}
                end={{ x: 1, y: 0.75 }}
                style={StyleSheet.absoluteFill}
              />
              <ThemedIcon
                icon={isPlaying ? PauseIcon : PlayIcon}
                size={30}
                color="#FFFFFF"
                fill="#FFFFFF"
              />
            </PressableScale>
            <IconButton
              icon={SkipNextIcon}
              accessibilityLabel="Next track"
              size={54}
              iconSize={IconSize.xl}
              onPress={next}
            />
            <IconButton
              icon={RepeatModeIcon}
              accessibilityLabel={
                repeatMode === 'one'
                  ? 'Repeat one'
                  : repeatMode === 'all'
                    ? 'Repeat all'
                    : 'Repeat off'
              }
              iconSize={22}
              active={repeatMode !== 'off'}
              onPress={toggleRepeat}
            />
          </View>

          <View style={styles.settingRow}>
            <SegmentedControl
              accessibilityLabel="Playback speed"
              options={PLAYBACK_SPEEDS.map((value) => ({ value, label: `${value}×` }))}
              value={speed}
              onValueChange={setSpeed}
              style={styles.speedControl}
              segmentStyle={styles.speedSegment}
            />
          </View>

          <View style={styles.settingRow}>
            <IconButton
              icon={isMuted || volume === 0 ? VolumeCrossIcon : VolumeLoudIcon}
              accessibilityLabel={isMuted ? 'Unmute' : 'Mute'}
              size={44}
              iconSize={IconSize.action}
              onPress={toggleMute}
            />
            <VolumeSlider volume={volume} muted={isMuted} onVolumeChange={setVolume} />
            <ThemedText type="numeric" themeColor="textSecondary" style={styles.volumeValue}>
              {isMuted ? 'Muted' : `${Math.round(volume * 100)}%`}
            </ThemedText>
          </View>

          {!showQueue && queueIndex < queue.length - 1 ? (
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Show up next"
              onPress={() => setShowQueue(true)}
              style={[
                styles.upNext,
                { backgroundColor: playerTheme.backgroundElement, borderColor: playerTheme.border },
              ]}>
              <View style={styles.upNextHeader}>
                <ThemedText type="label">Up Next</ThemedText>
                <ThemedText type="bodySmall" themeColor="textSecondary">
                  {queue.length - queueIndex - 1} tracks
                </ThemedText>
                <View style={styles.upNextChevron}>
                  <ThemedIcon icon={AltArrowUpIcon} size={18} color="textSecondary" />
                </View>
              </View>
              <View style={styles.upNextRow}>
                <MediaArtwork
                  uri={showArtwork ? queue[queueIndex + 1]?.artworkUri : null}
                  size={44}
                  radius={10}
                />
                <View style={styles.upNextCopy}>
                  <ThemedText type="label" numberOfLines={1}>
                    {queue[queueIndex + 1]?.title || queue[queueIndex + 1]?.uri}
                  </ThemedText>
                  <ThemedText type="bodySmall" themeColor="textSecondary" numberOfLines={1}>
                    {queue[queueIndex + 1]?.artist || 'Unknown artist'}
                  </ThemedText>
                </View>
                <IconButton
                  icon={PlayIcon}
                  accessibilityLabel={`Play ${queue[queueIndex + 1]?.title || 'next track'}`}
                  size={44}
                  iconSize={IconSize.md}
                  variant="plain"
                  onPress={() => playAt(queueIndex + 1)}
                />
              </View>
            </PressableScale>
          ) : null}

          {showQueue ? (
            <View
              style={[
                styles.queue,
                {
                  backgroundColor: playerTheme.backgroundElement,
                  borderColor: playerTheme.border,
                },
              ]}>
              <View style={styles.queueHeader}>
                <ThemedText type="label">Queue ({queue.length})</ThemedText>
                <IconButton
                  icon={CloseIcon}
                  accessibilityLabel="Hide queue"
                  iconSize={IconSize.smallAction}
                  onPress={() => setShowQueue(false)}
                />
              </View>
              {queue.length === 0 ? (
                <ThemedText type="bodySmall" themeColor="textSecondary">
                  The queue is empty. Add tracks from any library list.
                </ThemedText>
              ) : (
                queue.map((item, index) => (
                  <View
                    key={`${item.id}-${index}`}
                    style={[
                      styles.queueRow,
                      index === queueIndex && { backgroundColor: playerTheme.backgroundSelected },
                    ]}
                  >
                    <PressableScale
                      accessibilityRole="button"
                      accessibilityLabel={`Play ${item.title}${index === queueIndex ? ', now playing' : ''}`}
                      accessibilityState={{ selected: index === queueIndex }}
                      accessibilityActions={[
                        { name: 'moveUp' },
                        { name: 'moveDown' },
                        { name: 'remove' },
                      ]}
                      onAccessibilityAction={(event) => {
                        switch (event.nativeEvent.actionName) {
                          case 'moveUp':
                            moveQueueItem(index, index - 1);
                            break;
                          case 'moveDown':
                            moveQueueItem(index, index + 1);
                            break;
                          case 'remove':
                            removeFromQueue(index);
                            break;
                        }
                      }}
                      onPress={() => playAt(index)}
                      style={styles.queueInfo}
                    >
                      <MediaArtwork
                        uri={showArtwork ? item.artworkUri : null}
                        size={40}
                        radius={10}
                      />
                      <View style={styles.queueCopy}>
                        <ThemedText type="label" numberOfLines={queueLines}>
                          {item.title || item.uri}
                        </ThemedText>
                        <ThemedText type="bodySmall" themeColor="textSecondary" numberOfLines={queueLines}>
                          {item.artist || 'Unknown artist'}
                        </ThemedText>
                      </View>
                    </PressableScale>
                    <IconButton
                      icon={AltArrowUpIcon}
                      accessibilityLabel={`Move ${item.title || item.uri} up`}
                      iconSize={IconSize.smallAction}
                      variant="plain"
                      disabled={index === 0}
                      onPress={() => moveQueueItem(index, index - 1)}
                    />
                    <IconButton
                      icon={AltArrowDownIcon}
                      accessibilityLabel={`Move ${item.title || item.uri} down`}
                      iconSize={IconSize.smallAction}
                      variant="plain"
                      disabled={index === queue.length - 1}
                      onPress={() => moveQueueItem(index, index + 1)}
                    />
                    <IconButton
                      icon={TrashBin2Icon}
                      accessibilityLabel={`Remove ${item.title || item.uri} from queue`}
                      iconSize={IconSize.smallAction}
                      variant="plain"
                      onPress={() => removeFromQueue(index)}
                    />
                  </View>
                ))
              )}
            </View>
          ) : null}

          {Platform.OS === 'web' ? (
            <ThemedText type="footnote" themeColor="textSecondary" selectable>
              Shortcuts — Space/K play · ←/→ seek 10s · J/L seek · N/B tracks · 9/0 volume · M mute
              · S speed · Esc close
            </ThemedText>
          ) : null}

          <View style={{ height: Spacing.sm }} />
        </ScrollView>
      </ScreenBackground>
      <TrackSheetHost owner="player" />
    </ThemeOverrideProvider>
  );
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.base,
    gap: Spacing.base,
  },
  empty: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: Spacing.base,
    padding: Spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  headerCopy: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.half,
  },
  hero: {
    alignItems: 'center',
    gap: Spacing.xl,
  },
  artwork: {},
  trackInfo: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    // 12dp here + 16dp screen padding = the spec's 28dp info inset (§10).
    paddingHorizontal: Spacing.md,
  },
  trackCopy: {
    flex: 1,
    gap: Spacing.half,
    alignItems: 'center',
  },
  transport: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  playButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  speedControl: {
    flex: 1,
  },
  speedSegment: {
    flex: 1,
  },
  errorCard: {
    gap: Spacing.sm,
    padding: Spacing.sm,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  errorCopy: {
    gap: Spacing.half,
  },
  volumeValue: {
    minWidth: 52,
    flexShrink: 0,
    textAlign: 'right',
  },
  centeredText: {
    textAlign: 'center',
  },
  upNext: {
    gap: Spacing.sm,
    padding: Spacing.sm,
    borderRadius: Radius.xl,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  upNextHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  upNextChevron: {
    marginLeft: 'auto',
  },
  upNextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  upNextCopy: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.half,
  },
  bufferingLabel: {
    textAlign: 'center',
    marginTop: -Spacing.sm,
  },
  queue: {
    gap: Spacing.sm,
    padding: Spacing.sm,
    borderRadius: Radius.xl,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  queueHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  queueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.half,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
  },
  queueInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minWidth: 0,
    paddingVertical: Spacing.half,
  },
  queueCopy: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.half,
  },
});
