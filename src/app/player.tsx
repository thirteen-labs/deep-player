import {
  NavArrowDown,
  NavArrowUp,
  Heart,
  MoreHoriz,
  Playlist,
  MusicDoubleNote,
  Pause,
  Play,
  Repeat,
  RepeatOnce,
  Shuffle,
  SkipPrev,
  SkipNext,
  Trash,
  SoundHigh,
  SoundOff,
  Xmark,
} from 'iconoir-react-native';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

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

/** Full-screen audio player: artwork, transport, queue and player options. */
export default function AudioPlayerScreen() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const fontScale = useFontScale();
  const queueLines = fontScale === 'large' || fontScale === 'xlarge' ? 2 : 1;
  const [showQueue, setShowQueue] = useState(false);
  const showArtwork = useSettingsStore((s) => s.settings.player.showArtwork);

  const track = usePlayerStore((s) => s.track);
  const artworkPalette = useArtworkPalette(showArtwork ? track?.artworkUri : null);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isBuffering = usePlayerStore((s) => s.isBuffering);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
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
  const seekTo = usePlayerStore((s) => s.seekTo);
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

  const artworkSize = Math.min(340, Math.max(220, width - Spacing.four * 3));
  const playerTheme = artworkPalette ?? theme;
  const RepeatIcon = repeatMode === 'one' ? RepeatOnce : Repeat;

  if (!track) {
    return (
      <ThemeOverrideProvider theme={playerTheme}>
        <ScreenBackground>
          <ScrollView
            contentInsetAdjustmentBehavior="automatic"
            contentContainerStyle={styles.empty}
          >
            <EmptyState
              icon={MusicDoubleNote}
              message="Nothing playing"
              description="Open the music library to pick a track and it will show up here."
            />
            <AppButton label="Browse music" icon={MusicDoubleNote} onPress={() => router.push('/music')} />
          </ScrollView>
        </ScreenBackground>
        <TrackSheetHost owner="player" />
      </ThemeOverrideProvider>
    );
  }

  return (
    <ThemeOverrideProvider theme={playerTheme}>
      <ScreenBackground backdropBlur={artworkPalette ? 36 : 0}>
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={styles.content}
        >
          <View style={styles.header}>
            <IconButton
              icon={NavArrowDown}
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
              icon={Playlist}
              accessibilityLabel={showQueue ? 'Hide queue' : 'Show queue'}
              active={showQueue}
              onPress={() => setShowQueue((visible) => !visible)}
            />
            <IconButton
              icon={MoreHoriz}
              accessibilityLabel="Track options"
              onPress={() => openTrackSheet(track)}
            />
          </View>

          <View style={styles.hero}>
            <MediaArtwork
              uri={showArtwork ? track.artworkUri : null}
              size={artworkSize}
              radius={Radius.huge}
              shape="player"
              style={[
                styles.artwork,
                { boxShadow: `0 18px 45px ${withAlpha(playerTheme.text, 0.22)}` },
              ]}
            />
            <View style={styles.trackInfo}>
              <View style={styles.trackCopy}>
                <ThemedText type="title" numberOfLines={2} selectable>
                  {track.title || track.uri}
                </ThemedText>
                <ThemedText type="body" themeColor="textSecondary" numberOfLines={1} selectable>
                  {track.artist || 'Unknown artist'}
                </ThemedText>
              </View>
              <IconButton
                icon={Heart}
                accessibilityLabel={track.favorite ? 'Remove from favorites' : 'Add to favorites'}
                active={track.favorite}
                onPress={() => toggleFavorite(track.id)}
              />
            </View>
          </View>

          <Scrubber currentTime={currentTime} duration={duration} onSeek={seekTo} />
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
              icon={Shuffle}
              accessibilityLabel="Shuffle"
              active={shuffleMode === 'on'}
              onPress={toggleShuffle}
            />
            <IconButton
              icon={SkipPrev}
              accessibilityLabel="Previous track"
              size={54}
              iconSize={IconSize.xl}
              onPress={previous}
            />
            <IconButton
              icon={isPlaying ? Pause : Play}
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
              variant="primary"
              size={72}
              iconSize={IconSize.xxl}
              accessibilityState={{ busy: isBuffering }}
              onPress={togglePlay}
            />
            <IconButton
              icon={SkipNext}
              accessibilityLabel="Next track"
              size={54}
              iconSize={IconSize.xl}
              onPress={next}
            />
            <IconButton
              icon={RepeatIcon}
              accessibilityLabel={
                repeatMode === 'one'
                  ? 'Repeat one'
                  : repeatMode === 'all'
                    ? 'Repeat all'
                    : 'Repeat off'
              }
              active={repeatMode !== 'off'}
              onPress={toggleRepeat}
            />
          </View>

          <View style={styles.settingRow}>
            <ThemedText type="bodySmall" themeColor="textSecondary">
              Speed
            </ThemedText>
            <SegmentedControl
              accessibilityLabel="Playback speed"
              options={PLAYBACK_SPEEDS.map((value) => ({ value, label: `${value}×` }))}
              value={speed}
              onValueChange={setSpeed}
            />
          </View>

          <View style={styles.settingRow}>
            <IconButton
              icon={isMuted || volume === 0 ? SoundOff : SoundHigh}
              accessibilityLabel={isMuted ? 'Unmute' : 'Mute'}
              size={36}
              iconSize={IconSize.md}
              onPress={toggleMute}
            />
            <VolumeSlider volume={volume} muted={isMuted} onVolumeChange={setVolume} />
            <ThemedText type="numeric" themeColor="textSecondary" style={styles.volumeValue}>
              {isMuted ? 'Muted' : `${Math.round(volume * 100)}%`}
            </ThemedText>
          </View>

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
                  icon={Xmark}
                  accessibilityLabel="Hide queue"
                  iconSize={IconSize.sm}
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
                        radius={Radius.xs}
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
                      icon={NavArrowUp}
                      accessibilityLabel={`Move ${item.title || item.uri} up`}
                      iconSize={IconSize.sm}
                      variant="plain"
                      disabled={index === 0}
                      onPress={() => moveQueueItem(index, index - 1)}
                    />
                    <IconButton
                      icon={NavArrowDown}
                      accessibilityLabel={`Move ${item.title || item.uri} down`}
                      iconSize={IconSize.sm}
                      variant="plain"
                      disabled={index === queue.length - 1}
                      onPress={() => moveQueueItem(index, index + 1)}
                    />
                    <IconButton
                      icon={Trash}
                      accessibilityLabel={`Remove ${item.title || item.uri} from queue`}
                      iconSize={IconSize.sm}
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

          <View style={{ height: Spacing.two }} />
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
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    gap: Spacing.three,
  },
  empty: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  headerCopy: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.half,
  },
  hero: {
    alignItems: 'center',
    gap: Spacing.four,
  },
  artwork: {},
  trackInfo: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  trackCopy: {
    flex: 1,
    gap: Spacing.half,
  },
  transport: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  errorCard: {
    gap: Spacing.two,
    padding: Spacing.two,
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
  bufferingLabel: {
    textAlign: 'center',
    marginTop: -Spacing.two,
  },
  queue: {
    gap: Spacing.two,
    padding: Spacing.two,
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
    gap: Spacing.two,
    minWidth: 0,
    paddingVertical: Spacing.half,
  },
  queueCopy: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.half,
  },
});
