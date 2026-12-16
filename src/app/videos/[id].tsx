import { useEvent, useEventListener } from 'expo';
import { AltArrowLeftIcon } from '@solar-icons/react-native/linear/alt-arrow-left';
import { LockIcon } from '@solar-icons/react-native/linear/lock';
import { LockUnlockedIcon } from '@solar-icons/react-native/linear/lock-unlocked';
import { MaximizeIcon } from '@solar-icons/react-native/linear/maximize';
import { MenuDotsIcon } from '@solar-icons/react-native/linear/menu-dots';
import { MinimizeIcon } from '@solar-icons/react-native/linear/minimize';
import { PauseIcon } from '@solar-icons/react-native/linear/pause';
import { PlayIcon } from '@solar-icons/react-native/linear/play';
import { RewindBackIcon } from '@solar-icons/react-native/linear/rewind-back';
import { RewindForwardIcon } from '@solar-icons/react-native/linear/rewind-forward';
import { VolumeCrossIcon } from '@solar-icons/react-native/linear/volume-cross';
import { VolumeLoudIcon } from '@solar-icons/react-native/linear/volume-loud';
import { WindowFrameIcon } from '@solar-icons/react-native/linear/window-frame';
import { NavigationBar } from 'expo-navigation-bar';
import { router, useLocalSearchParams } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  isPictureInPictureSupported,
  VideoView,
  useVideoPlayer,
  type VideoContentFit,
  type VideoPlayer,
} from 'expo-video';

import { ThemeOverrideProvider } from '@/components/theme-override';
import { ThemedIcon } from '@/components/ui/themed-icon';
import { ThemedText } from '@/components/themed-text';
import { AppButton, IconButton, PressableScale, Scrubber, SegmentedControl } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { isCapabilitySupported } from '@/features/settings/capabilities/capability.registry';
import { useSettingsStore } from '@/features/settings/store/settings.store';
import { useArtworkPalette } from '@/hooks/use-artwork-palette';
import { useMediaShortcuts } from '@/hooks/use-media-shortcuts';
import { useTheme } from '@/hooks/use-theme';
import { useDbStore } from '@/lib/db/store';
import { runTracked } from '@/lib/errors';
import { usePlayerStore } from '@/stores/player-store';
import { usePlaytimeStore } from '@/stores/playtime-store';
import { withAlpha } from '@/utils/color';
import { END_GUARD_SECONDS } from '@/utils/continue';
import { clampFinite } from '@/utils/number';

const SAVE_INTERVAL_SECONDS = 5;
const MIN_SAVE_SECONDS = 10;
const VIDEO_SPEEDS = [1, 1.25, 1.5, 2, 0.75, 0.5] as const;

type FitMode = 'contain' | 'fill' | 'cover';

const FIT_OPTIONS: { value: FitMode; label: string }[] = [
  { value: 'contain', label: 'Fit' },
  { value: 'fill', label: 'Fill' },
  { value: 'cover', label: 'Zoom' },
];

const BRIGHTNESS_OPTIONS: { value: number; label: string }[] = [
  { value: 100, label: '100%' },
  { value: 75, label: '75%' },
  { value: 50, label: '50%' },
];

const SUBTITLE_OPTIONS: { value: 'off' | 'on'; label: string }[] = [
  { value: 'off', label: 'Off' },
  { value: 'on', label: 'On' },
];

/** One labelled row in the in-player options panel. */
function OptionRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.optionRow}>
      <ThemedText type="bodySmall" themeColor="textSecondary">
        {label}
      </ThemedText>
      {children}
    </View>
  );
}

/** Maps the settings zoom/aspect preferences onto expo-video's content fit. */
function resolveContentFit(
  zoomMode: 'fit' | 'fill' | 'zoom',
  aspectRatio: 'fit' | 'fill' | 'crop' | 'stretch',
): VideoContentFit {
  if (zoomMode === 'zoom' || aspectRatio === 'crop') return 'cover';
  if (zoomMode === 'fill' || aspectRatio === 'fill' || aspectRatio === 'stretch') return 'fill';
  return 'contain';
}

/** Converts the current physical orientation into a lock policy. */
function lockForOrientation(
  orientation: ScreenOrientation.Orientation,
): ScreenOrientation.OrientationLock {
  const Lock = ScreenOrientation.OrientationLock;
  switch (orientation) {
    case ScreenOrientation.Orientation.LANDSCAPE_LEFT:
      return Lock.LANDSCAPE_LEFT;
    case ScreenOrientation.Orientation.LANDSCAPE_RIGHT:
      return Lock.LANDSCAPE_RIGHT;
    case ScreenOrientation.Orientation.PORTRAIT_DOWN:
      return Lock.PORTRAIT_DOWN;
    case ScreenOrientation.Orientation.PORTRAIT_UP:
      return Lock.PORTRAIT_UP;
    default:
      return Lock.DEFAULT;
  }
}

/**
 * Scrubber with the time subscription kept local, so timeUpdate ticks
 * re-render only the progress bar instead of the whole player screen.
 */
function VideoScrubber({
  player,
  onSeek,
}: {
  player: VideoPlayer;
  onSeek: (seconds: number) => void;
}) {
  const { currentTime } = useEvent(player, 'timeUpdate', {
    currentTime: player.currentTime,
    currentLiveTimestamp: player.currentLiveTimestamp,
    currentOffsetFromLive: player.currentOffsetFromLive,
    bufferedPosition: player.bufferedPosition,
  });

  return (
    <Scrubber currentTime={currentTime} duration={player.duration} onSeek={onSeek} variant="overlay" />
  );
}

/**
 * Immersive video player with an mpv-style overlay: tap for controls, seek in
 * configurable steps, cycle speed, PiP/fullscreen, and keyboard shortcuts on web.
 */
export default function VideoPlayerScreen() {
  const { id } = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const baseTheme = useTheme();
  const trackId = String(id ?? '');
  const track = useDbStore((s) => s.publicTracks.find((t) => t.id === trackId));
  const artworkPalette = useArtworkPalette(track?.artworkUri);
  const theme = artworkPalette ?? baseTheme;
  const setPlaybackPosition = useDbStore((s) => s.setPlaybackPosition);
  const recordPlayback = useDbStore((s) => s.recordPlayback);
  const videoSettings = useSettingsStore((s) => s.settings.video);
  const playbackSettings = useSettingsStore((s) => s.settings.playback);
  const notificationSettings = useSettingsStore((s) => s.settings.notifications);

  // Captured once per route so periodic position writes never re-trigger resume.
  const [initialPosition] = useState(
    () => useDbStore.getState().playbackPositions[trackId] ?? 0,
  );
  // The configured default speed is applied once, at player creation.
  const [speed, setSpeed] = useState(() => {
    const { audio: audioPrefs, playback: playbackPrefs } = useSettingsStore.getState().settings;
    return clampFinite(
      audioPrefs.defaultSpeed !== 1 ? audioPrefs.defaultSpeed : playbackPrefs.defaultSpeed,
      0.25,
      4,
      1,
    );
  });
  // Prefer the offline copy when one exists; fall back to the scanned URI.
  const videoUri = track?.localUri ?? track?.uri ?? null;

  const lockScreenActive =
    playbackSettings.notificationControls && notificationSettings.lockScreenControls;
  const videoAudioMixingMode =
    playbackSettings.audioFocus === 'strict' || lockScreenActive
      ? 'doNotMix'
      : playbackSettings.duckOnInterruption
        ? 'duckOthers'
        : 'mixWithOthers';

  const player = useVideoPlayer(videoUri, (p) => {
    p.timeUpdateEventInterval = 0.25;
    p.staysActiveInBackground = playbackSettings.backgroundVideoAudio;
    p.showNowPlayingNotification = lockScreenActive && notificationSettings.playbackNotification;
    p.audioMixingMode = videoAudioMixingMode;
    p.preservesPitch = true;
    p.playbackRate = speed;
  }, {
    seekBackwardIncrement: videoSettings.doubleTapSeek,
    seekForwardIncrement: videoSettings.doubleTapSeek,
    // Android only. Omitted until expo-video contains the fix for
    // https://github.com/expo/expo/pull/52545: the option is applied to the
    // player after build() on the JS thread, which throws a wrong-thread error
    // and stops every video from opening. Without it ExoPlayer keeps its
    // default 'onlyIfSeamless' behaviour. Settings > frameRateMode 'original'
    // has no effect until expo-video 58 includes that fix.
  });

  // Native player properties are mutable; keep them in sync with live settings.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/immutability -- mutating the native player is intentional.
    player.staysActiveInBackground = playbackSettings.backgroundVideoAudio;
    player.showNowPlayingNotification =
      lockScreenActive && notificationSettings.playbackNotification;
    player.audioMixingMode = videoAudioMixingMode;
  }, [
    player,
    playbackSettings.backgroundVideoAudio,
    playbackSettings.notificationControls,
    playbackSettings.audioFocus,
    playbackSettings.duckOnInterruption,
    notificationSettings.playbackNotification,
    notificationSettings.lockScreenControls,
    lockScreenActive,
    videoAudioMixingMode,
  ]);

  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const { status, error } = useEvent(player, 'statusChange', {
    status: player.status,
    error: undefined,
  });

  const viewRef = useRef<VideoView>(null);
  const latestTime = useRef(initialPosition);
  const lastSaved = useRef(initialPosition);
  const completed = useRef(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoFullscreenDone = useRef(false);

  const [controlsVisible, setControlsVisible] = useState(true);
  const [showOptions, setShowOptions] = useState(false);
  const [locked, setLocked] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [subtitlesOn, setSubtitlesOn] = useState(false);
  // Player-local aspect ratio (new-design.md §11), seeded from user settings.
  const [fitMode, setFitMode] = useState<FitMode>(() => {
    const { zoomMode, aspectRatio } = useSettingsStore.getState().settings.video;
    return resolveContentFit(zoomMode, aspectRatio) as FitMode;
  });
  const [isMuted, setIsMuted] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isInPip, setIsInPip] = useState(false);
  const pipNativeSupported = useMemo(() => isPictureInPictureSupported(), []);
  const pipSupported =
    pipNativeSupported &&
    videoSettings.pipEnabled &&
    isCapabilitySupported('video.pictureInPicture');
  const controlsTimeoutMs = Math.min(15000, Math.max(1000, videoSettings.autoHideControls));

  // Per-video system chrome settings restore their previous state on exit.
  useEffect(() => {
    if (Platform.OS === 'web' || !isCapabilitySupported('system.statusBar')) return;
    StatusBar.setHidden(!videoSettings.showStatusBar, 'fade');
    return () => StatusBar.setHidden(false, 'fade');
  }, [videoSettings.showStatusBar]);

  useEffect(() => {
    if (Platform.OS !== 'android' || !isCapabilitySupported('system.navigationBar')) return;
    NavigationBar.setHidden(!videoSettings.showNavigationBar);
    return () => NavigationBar.setHidden(false);
  }, [videoSettings.showNavigationBar]);

  useEffect(() => {
    if (Platform.OS === 'web' || !videoSettings.rotationLock) return;
    let cancelled = false;
    let previousLock: ScreenOrientation.OrientationLock | null = null;
    void (async () => {
      try {
        previousLock = await ScreenOrientation.getOrientationLockAsync();
        const orientation = await ScreenOrientation.getOrientationAsync();
        if (!cancelled) await ScreenOrientation.lockAsync(lockForOrientation(orientation));
      } catch (cause) {
        console.warn('Could not lock video orientation', cause);
      }
    })();
    return () => {
      cancelled = true;
      if (previousLock !== null) void ScreenOrientation.lockAsync(previousLock);
    };
  }, [videoSettings.rotationLock]);

  /**
   * Opens the current file and resumes where the track left off. A rejected
   * `replaceAsync` is the only signal for a damaged or unsupported file, so it
   * becomes a visible error state with a retry action.
   */
  const openVideo = () => {
    if (!videoUri || !trackId) return;
    // Read again at load time in case the library finished loading after mount.
    const resumeAt = useDbStore.getState().playbackPositions[trackId] ?? initialPosition;
    completed.current = false;
    latestTime.current = resumeAt;
    lastSaved.current = resumeAt;
    void player
      .replaceAsync(videoUri)
      .then(() => {
        setLoadError(null);
        const duration = track?.durationMs ? track.durationMs / 1000 : player.duration;
        if (
          resumeAt > MIN_SAVE_SECONDS &&
          (duration <= 0 || resumeAt < duration - END_GUARD_SECONDS)
        ) {
          player.currentTime = resumeAt;
        }
        if (playbackSettings.playbackHistory) runTracked('video:recordHistory', () => recordPlayback(trackId));
      })
      .catch((cause: unknown) => {
        console.warn('Video load failed', cause);
        setLoadError('This video could not be opened. The file may be damaged or unsupported.');
      });
  };

  // The mount effect and the retry button share one load path.
  useEffect(() => {
    openVideo();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- openVideo is recreated each render; the values it reads are listed here.
  }, [
    videoUri,
    player,
    trackId,
    track?.durationMs,
    initialPosition,
    recordPlayback,
    playbackSettings.playbackHistory,
  ]);

  useEventListener(player, 'timeUpdate', ({ currentTime: time }) => {
    latestTime.current = time;
    usePlaytimeStore.getState().recordSample('video', time, player.playing);
    if (time - lastSaved.current >= SAVE_INTERVAL_SECONDS) {
      lastSaved.current = time;
      runTracked('video:persistPosition', () => setPlaybackPosition(trackId, time));
    }
  });

  useEventListener(player, 'playToEnd', () => {
    completed.current = true;
    latestTime.current = 0;
    runTracked('video:persistPosition', () => setPlaybackPosition(trackId, 0));
  });

  useEffect(
    () => () => {
      const time = latestTime.current;
      const duration = player.duration;
      const worthSaving =
        !completed.current &&
        time >= MIN_SAVE_SECONDS &&
        (duration <= 0 || time < duration - END_GUARD_SECONDS);
      runTracked('video:persistPosition', () => setPlaybackPosition(trackId, worthSaving ? time : 0));
    },
    [player, trackId, setPlaybackPosition],
  );

  const pauseAudioPlayback = useCallback(() => {
    const audioState = usePlayerStore.getState();
    if (audioState.isPlaying) audioState.pause();
    audioState.audioPlayer?.setActiveForLockScreen(false);
  }, []);

  const togglePlay = useCallback(() => {
    if (player.playing) {
      player.pause();
      return;
    }
    pauseAudioPlayback();
    player.play();
  }, [pauseAudioPlayback, player]);

  const seekBy = useCallback(
    (seconds: number) => {
      player.seekBy(seconds);
      latestTime.current = Math.max(0, latestTime.current + seconds);
      lastSaved.current = latestTime.current;
    },
    [player],
  );

  const seekTo = useCallback(
    // eslint-disable-next-line react-hooks/immutability -- seeking is an imperative player command.
    (seconds: number) => {
      // eslint-disable-next-line react-hooks/immutability -- seeking is an imperative player command.
      player.currentTime = seconds;
      latestTime.current = seconds;
      lastSaved.current = seconds;
    },
    [player],
  );

  const toggleMute = useCallback(() => {
    const next = !player.muted;
    // eslint-disable-next-line react-hooks/immutability -- mutating the native player is intentional.
    player.muted = next;
    setIsMuted(next);
  }, [player]);

  const adjustVolume = useCallback(
    (delta: number) => {
      const next = Math.min(1, Math.max(0, player.volume + delta));
      // eslint-disable-next-line react-hooks/immutability -- mutating the native player is intentional.
      player.volume = next;
      if (next > 0 && player.muted) {
        player.muted = false;
        setIsMuted(false);
      }
    },
    [player],
  );

  const cycleSpeed = useCallback(() => {
    const index = VIDEO_SPEEDS.indexOf(speed as (typeof VIDEO_SPEEDS)[number]);
    const next = VIDEO_SPEEDS[(index + 1) % VIDEO_SPEEDS.length] ?? 1;
    // eslint-disable-next-line react-hooks/immutability -- mutating the native player is intentional.
    player.playbackRate = next;
    setSpeed(next);
  }, [player, speed]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (isFullscreen) await viewRef.current?.exitFullscreen();
      else await viewRef.current?.enterFullscreen();
    } catch (cause) {
      console.warn('Fullscreen toggle failed', cause);
    }
  }, [isFullscreen]);

  const togglePictureInPicture = useCallback(async () => {
    try {
      if (isInPip) await viewRef.current?.stopPictureInPicture();
      else await viewRef.current?.startPictureInPicture();
    } catch (cause) {
      console.warn('Picture-in-Picture toggle failed', cause);
    }
  }, [isInPip]);

  // Paused videos and the options panel keep the controls pinned.
  const scheduleHide = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    if (!isPlaying || showOptions) return;
    hideTimer.current = setTimeout(() => {
      setControlsVisible(false);
      setShowOptions(false);
    }, controlsTimeoutMs);
  }, [isPlaying, showOptions, controlsTimeoutMs]);

  useEffect(() => {
    if (!isPlaying) return;
    scheduleHide();
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [isPlaying, scheduleHide]);

  const toggleControls = useCallback(() => {
    if (locked) return;
    const next = !controlsVisible;
    setControlsVisible(next);
    if (!next) setShowOptions(false);
    if (next) scheduleHide();
  }, [controlsVisible, locked, scheduleHide]);

  const setSubtitles = useCallback(
    (on: boolean) => {
      const next = on ? (player.availableSubtitleTracks ?? [])[0] : null;
      if (on && !next) return;
      // eslint-disable-next-line react-hooks/immutability -- mutating the native player is intentional.
      player.subtitleTrack = next;
      setSubtitlesOn(on);
    },
    [player],
  );

  // Settings can request fullscreen on playback once per video.
  useEffect(() => {
    if (!isPlaying) return;
    pauseAudioPlayback();
  }, [isPlaying, pauseAudioPlayback]);

  useEffect(() => {
    if (!videoSettings.fullscreenOnPlay || !isPlaying || isFullscreen || autoFullscreenDone.current) {
      return;
    }
    autoFullscreenDone.current = true;
    void viewRef.current?.enterFullscreen().catch((cause: unknown) => {
      console.warn('Auto-fullscreen failed', cause);
    });
  }, [isPlaying, isFullscreen, videoSettings.fullscreenOnPlay]);

  // expo-video can select embedded/subtitle tracks; styling is engine-gated.
  useEffect(() => {
    const { enabled, autoLoad, preferredLanguage } = videoSettings.subtitles;
    if (!enabled || !autoLoad || status !== 'readyToPlay') {
      if (player.subtitleTrack) {
        // eslint-disable-next-line react-hooks/immutability -- mutating the native player is intentional.
        player.subtitleTrack = null;
      }
      return;
    }
    const tracks = player.availableSubtitleTracks ?? [];
    if (tracks.length === 0) return;
    // 'system' means no preference: take the default track of the file.
    const language = preferredLanguage === 'system' ? '' : preferredLanguage;
    const match =
      (language
        ? tracks.find((track) => track.language?.toLowerCase().startsWith(language))
        : undefined) ??
      tracks.find((track) => track.isDefault) ??
      tracks[0];
    if (match && player.subtitleTrack !== match) {
      player.subtitleTrack = match;
    }
  }, [player, status, videoSettings.subtitles]);

  const shortcuts = useMemo(
    () => ({
      togglePlay,
      seekBy,
      toggleMute,
      adjustVolume,
      cycleSpeed,
      toggleFullscreen: () => void toggleFullscreen(),
      togglePictureInPicture: pipSupported ? () => void togglePictureInPicture() : undefined,
      toggleControls,
      close: () => router.back(),
    }),
    [
      togglePlay,
      seekBy,
      toggleMute,
      adjustVolume,
      cycleSpeed,
      toggleFullscreen,
      togglePictureInPicture,
      pipSupported,
      toggleControls,
    ],
  );
  useMediaShortcuts(shortcuts);

  // Keep controls pinned while paused; auto-hide only applies during playback.
  const controlsShown = !locked && (controlsVisible || !isPlaying);
  const dimOpacity = (100 - brightness) / 100;
  const subtitleTracks = player.availableSubtitleTracks ?? [];
  const audioTracks = player.availableAudioTracks ?? [];

  const statusMessage = error
    ? 'This video could not be loaded.'
    : status === 'loading'
      ? 'Loading video…'
      : null;

  const glassStyle = {
    backgroundColor: withAlpha(theme.text, 0.12),
    borderColor: theme.glassBorder,
    borderWidth: 1,
  };

  return (
    <ThemeOverrideProvider theme={theme}>
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={[styles.stage, { backgroundColor: theme.background }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Toggle player controls"
          accessibilityState={{ expanded: controlsShown }}
          onPress={toggleControls}
          style={StyleSheet.absoluteFill}
        />
        <VideoView
          ref={viewRef}
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit={fitMode}
          nativeControls={false}
          allowsPictureInPicture={pipSupported}
          fullscreenOptions={{
            enable: true,
            orientation:
              videoSettings.orientation === 'auto' ? 'default' : videoSettings.orientation,
          }}
          onFullscreenEnter={() => setIsFullscreen(true)}
          onFullscreenExit={() => setIsFullscreen(false)}
          onPictureInPictureStart={() => setIsInPip(true)}
          onPictureInPictureStop={() => setIsInPip(false)}
          pointerEvents="none"
        />

        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: '#000000', opacity: dimOpacity },
          ]}
        />

        {statusMessage ? (
          <View
            accessible
            accessibilityRole={error ? 'alert' : undefined}
            accessibilityLiveRegion="polite"
            style={[styles.statusBadge, { backgroundColor: withAlpha(theme.background, 0.78) }]}
            pointerEvents="none">
            <ThemedText type="bodySmall" style={{ color: theme.text }}>
              {statusMessage}
            </ThemedText>
          </View>
        ) : null}

        {loadError ? (
          <View
            accessible
            accessibilityRole="alert"
            style={[styles.loadError, { backgroundColor: withAlpha(theme.background, 0.86) }]}>
            <ThemedText type="bodySmall" style={{ color: theme.text, textAlign: 'center' }}>
              {loadError}
            </ThemedText>
            <AppButton
              label="Try again"
              size="small"
              variant="ghost"
              onPress={() => {
                openVideo();
              }}
            />
          </View>
        ) : null}

        {!isPlaying && !statusMessage ? (
          <View
            style={[styles.centerBadge, { backgroundColor: withAlpha(theme.background, 0.68) }]}
            pointerEvents="none">
            <ThemedIcon icon={PlayIcon} size={36} color="text" fill={theme.text} />
          </View>
        ) : null}

        {controlsShown ? (
          <View style={styles.overlay} pointerEvents="box-none">
            <View
              style={[
                styles.topBar,
                {
                  backgroundColor: withAlpha(theme.background, 0.72),
                  paddingTop: insets.top + Spacing.two,
                },
              ]}>
              <IconButton
                icon={AltArrowLeftIcon}
                accessibilityLabel="Back to videos"
                style={[styles.glassButton, glassStyle]}
                onPress={() => router.back()}
              />
              <View style={styles.titleCopy}>
                <ThemedText type="label" themeColor="text" numberOfLines={1}>
                  {track?.title || 'Video'}
                </ThemedText>
                <ThemedText type="bodySmall" themeColor="textSecondary" numberOfLines={1}>
                  {track?.artist || ''}
                </ThemedText>
              </View>
              {pipSupported ? (
                <IconButton
                  icon={WindowFrameIcon}
                  accessibilityLabel={isInPip ? 'Exit Picture-in-Picture' : 'Picture-in-Picture'}
                  active={isInPip}
                  style={[styles.glassButton, glassStyle]}
                  onPress={() => void togglePictureInPicture()}
                />
              ) : null}
              <IconButton
                icon={MenuDotsIcon}
                accessibilityLabel={showOptions ? 'Hide video options' : 'Show video options'}
                active={showOptions}
                accessibilityState={{ expanded: showOptions }}
                style={[styles.glassButton, glassStyle]}
                onPress={() => setShowOptions((visible) => !visible)}
              />
              <IconButton
                icon={LockIcon}
                accessibilityLabel="Lock player controls"
                style={[styles.glassButton, glassStyle]}
                onPress={() => {
                  setShowOptions(false);
                  setLocked(true);
                }}
              />
            </View>

            <View
              style={[
                styles.bottomBar,
                {
                  backgroundColor: withAlpha(theme.background, 0.8),
                  paddingBottom: insets.bottom + Spacing.three,
                },
              ]}>
              {showOptions ? (
                <View
                  style={[
                    styles.options,
                    {
                      backgroundColor: withAlpha(theme.background, 0.92),
                      borderColor: theme.border,
                    },
                  ]}>
                  <OptionRow label="Aspect ratio">
                    <SegmentedControl
                      accessibilityLabel="Aspect ratio"
                      options={FIT_OPTIONS}
                      value={fitMode}
                      onValueChange={setFitMode}
                    />
                  </OptionRow>
                  <OptionRow label="Brightness">
                    <SegmentedControl
                      accessibilityLabel="Brightness"
                      options={BRIGHTNESS_OPTIONS}
                      value={brightness}
                      onValueChange={setBrightness}
                    />
                  </OptionRow>
                  {audioTracks.length > 1 ? (
                    <OptionRow label="Audio track">
                      <SegmentedControl
                        accessibilityLabel="Audio track"
                        options={audioTracks.map((audio, index) => ({
                          value: index,
                          label: audio.label || audio.language || `Track ${index + 1}`,
                        }))}
                        value={Math.max(
                          0,
                          audioTracks.findIndex((audio) => audio.id === player.audioTrack?.id),
                        )}
                        onValueChange={(index) => {
                          const audio = audioTracks[index];
                          if (!audio) return;
                          // eslint-disable-next-line react-hooks/immutability -- mutating the native player is intentional.
                          player.audioTrack = audio;
                        }}
                      />
                    </OptionRow>
                  ) : null}
                  {subtitleTracks.length > 0 ? (
                    <OptionRow label="Subtitles">
                      <SegmentedControl
                        accessibilityLabel="Subtitles"
                        options={SUBTITLE_OPTIONS}
                        value={subtitlesOn ? 'on' : 'off'}
                        onValueChange={(next) => setSubtitles(next === 'on')}
                      />
                    </OptionRow>
                  ) : null}
                </View>
              ) : null}
              <VideoScrubber player={player} onSeek={seekTo} />
              <View style={styles.transport}>
                <IconButton
                  icon={isPlaying ? PauseIcon : PlayIcon}
                  accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
                  variant="primary"
                  size={54}
                  iconSize={24}
                  onPress={togglePlay}
                />
                <IconButton
                  icon={RewindBackIcon}
                  accessibilityLabel={`Back ${videoSettings.doubleTapSeek} seconds`}
                  size={44}
                  iconSize={20}
                  style={[styles.glassButton, glassStyle]}
                  onPress={() => seekBy(-videoSettings.doubleTapSeek)}
                />
                <IconButton
                  icon={RewindForwardIcon}
                  accessibilityLabel={`Forward ${videoSettings.doubleTapSeek} seconds`}
                  size={44}
                  iconSize={20}
                  style={[styles.glassButton, glassStyle]}
                  onPress={() => seekBy(videoSettings.doubleTapSeek)}
                />
                <IconButton
                  icon={isMuted ? VolumeCrossIcon : VolumeLoudIcon}
                  accessibilityLabel={isMuted ? 'Unmute' : 'Mute'}
                  accessibilityState={{ selected: isMuted }}
                  iconSize={20}
                  style={[styles.glassButton, glassStyle]}
                  onPress={toggleMute}
                />
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel={`Playback speed ${speed}×`}
                  accessibilityHint="Double tap to cycle speed"
                  accessibilityValue={{ text: `${speed} times` }}
                  onPress={cycleSpeed}
                  style={[styles.speedButton, glassStyle]}>
                  <ThemedText type="label" style={{ color: theme.text }}>
                    {speed}×
                  </ThemedText>
                </PressableScale>
                <IconButton
                  icon={isFullscreen ? MinimizeIcon : MaximizeIcon}
                  accessibilityLabel={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                  size={44}
                  iconSize={20}
                  style={[styles.glassButton, glassStyle]}
                  onPress={() => void toggleFullscreen()}
                />
              </View>
            </View>
          </View>
          ) : null}

        {locked ? (
          <View style={styles.lockedBar} pointerEvents="box-none">
            <IconButton
              icon={LockUnlockedIcon}
              accessibilityLabel="Unlock player controls"
              size={52}
              iconSize={22}
              style={[styles.glassButton, glassStyle]}
              onPress={() => setLocked(false)}
            />
          </View>
        ) : null}
        </View>
      </View>
    </ThemeOverrideProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  stage: {
    flex: 1,
    overflow: 'hidden',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.two,
  },
  titleCopy: {
    flex: 1,
    gap: Spacing.half,
  },
  bottomBar: {
    gap: Spacing.two,
    padding: Spacing.two,
    paddingBottom: Spacing.three,
  },
  transport: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.half,
  },
  glassButton: {},
  speedButton: {
    minWidth: 46,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
    borderCurve: 'continuous',
  },
  loadError: {
    position: 'absolute',
    left: Spacing.four,
    right: Spacing.four,
    top: '42%',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: 16,
  },
  statusBadge: {
    position: 'absolute',
    alignSelf: 'center',
    top: '45%',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 16,
    borderCurve: 'continuous',
  },
  centerBadge: {
    position: 'absolute',
    alignSelf: 'center',
    top: '50%',
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  options: {
    gap: Spacing.two,
    padding: Spacing.two,
    borderRadius: 20,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  optionRow: {
    gap: Spacing.one,
  },
  lockedBar: {
    position: 'absolute',
    right: Spacing.three,
    bottom: Spacing.three,
  },
});
