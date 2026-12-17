import { useEffect } from 'react';
import { create } from 'zustand';
import type { AudioPlaylist, AudioPlaylistLoopMode, AudioPlaylistStatus } from 'expo-audio';

import {
  createInterruptionLedger,
  isSystemStop,
  noteAutoResumeIntent,
  noteEnginePlaying,
  notePlayIntent,
  noteSystemStop,
  noteUserPause,
  RESUME_DELAY_MS,
  takeResumeWanted,
} from '@/lib/audio/interruption';
import { useAppAudio } from '@/lib/audio/player';
import { useDbStore } from '@/lib/db/store';
import { usePlaytimeStore } from '@/stores/playtime-store';
import type { Track } from '@/lib/db/schema';
import { reportError, runTracked } from '@/lib/errors';
import { registerAppStateHandler, AppStatePhase } from '@/lib/lifecycle/app-state';
import { readPlayerSession, writePlayerSession } from '@/lib/storage/player-session';
import { clamp } from '@/utils/number';

export type RepeatMode = 'off' | 'one' | 'all';
export type ShuffleMode = 'off' | 'on';

/** Playback rates offered by both player UIs (Android caps expo-audio at 2x). */
export const PLAYBACK_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

/** Durations (minutes) offered by the sleep timer. */
export const SLEEP_TIMER_MINUTES = [5, 10, 15, 30, 45, 60] as const;

export type SleepTimer =
  | { kind: 'duration'; minutes: number }
  /** Pauses when the current track finishes instead of advancing. */
  | { kind: 'track' };

/** Behavioral preferences supplied by the settings module (never persisted twice). */
export interface PlaybackPreferences {
  autoPlayNext: boolean;
  rememberPosition: boolean;
  resumeBehavior: 'always' | 'ask' | 'never';
  autoStopAfterCurrent: boolean;
  sleepTimerDefault: number;
  playbackHistory: boolean;
  preloadNextMedia: boolean;
  notificationControls: boolean;
  continueAfterInterruption: boolean;
  /** Remove the lock-screen notification when playback stops. */
  removeNotificationOnStop: boolean;
  notificationOptions: {
    showArtwork: boolean;
    showControls: boolean;
    showProgress: boolean;
  };
}

export const DEFAULT_PLAYBACK_PREFERENCES: PlaybackPreferences = {
  autoPlayNext: true,
  rememberPosition: true,
  resumeBehavior: 'always',
  autoStopAfterCurrent: false,
  sleepTimerDefault: 0,
  playbackHistory: true,
  preloadNextMedia: true,
  notificationControls: true,
  continueAfterInterruption: false,
  removeNotificationOnStop: true,
  notificationOptions: { showArtwork: true, showControls: true, showProgress: true },
};

/** Registered by the settings runtime so store code stays UI-independent. */
type ResumePromptHandler = (track: Track, seconds: number) => Promise<boolean>;
let resumePromptHandler: ResumePromptHandler | null = null;

export function registerResumePrompt(handler: ResumePromptHandler | null): void {
  resumePromptHandler = handler;
}

let sleepTimeout: ReturnType<typeof setTimeout> | null = null;

function clearSleepTimeout() {
  if (sleepTimeout) {
    clearTimeout(sleepTimeout);
    sleepTimeout = null;
  }
}

let lastTrackId: string | null = null;
let interruptionPausedBySystem = false;
let wasPlayingBeforeBackground = false;

/** expo-audio emits no interruption event, so this ledger infers system stops. */
const interruption = createInterruptionLedger();
let interruptionTimer: ReturnType<typeof setTimeout> | null = null;

function clearInterruptionTimer() {
  if (interruptionTimer) {
    clearTimeout(interruptionTimer);
    interruptionTimer = null;
  }
}

function clearInterruptionResumeFlags() {
  interruptionPausedBySystem = false;
  wasPlayingBeforeBackground = false;
}

/** Only write progress to SQLite every few seconds (plus explicit stop/switch events). */
const PERSIST_INTERVAL_SECONDS = 5;
let lastPersisted: { trackId: string; seconds: number } | null = null;
/** Ignores early status ticks while a resume/seek is still being applied. */
let resumeGuard: { trackId: string; target: number } | null = null;

function persistProgress(trackId: string | null | undefined, seconds: number, force = false) {
  if (!trackId) return;
  const value = Math.max(0, seconds);
  if (
    !force &&
    lastPersisted?.trackId === trackId &&
    Math.abs(value - lastPersisted.seconds) < PERSIST_INTERVAL_SECONDS
  ) {
    return;
  }
  lastPersisted = { trackId, seconds: value };
  runTracked('playback:persistPosition', useDbStore.getState().setPlaybackPosition(trackId, value));
}

function clearPersistedProgress(trackId: string | null | undefined) {
  if (!trackId) return;
  lastPersisted = { trackId, seconds: 0 };
  runTracked('playback:clearPosition', useDbStore.getState().setPlaybackPosition(trackId, 0));
}

/**
 * Pre-shuffle order, kept outside state so it is never rendered or persisted.
 * Cleared as soon as the queue changes, so shuffle-off never resurrects a
 * stale order (fix-list M3 / C4).
 */
let preShuffleQueue: { queue: Track[]; index: number } | null = null;

function dropShuffleCopy(): void {
  preShuffleQueue = null;
}

/** The playlist engine only gets the tracks up to the current one when playback must stop at its end. */
function stopAtEndActive(state: {
  sleepTimer: SleepTimer | null;
  preferences: PlaybackPreferences;
}): boolean {
  return (
    state.sleepTimer?.kind === 'track' ||
    state.preferences.autoStopAfterCurrent ||
    !state.preferences.autoPlayNext
  );
}

function loopModeFor(repeatMode: RepeatMode, stopAtEnd: boolean): AudioPlaylistLoopMode {
  if (stopAtEnd) return 'none';
  if (repeatMode === 'one') return 'single';
  if (repeatMode === 'all') return 'all';
  return 'none';
}

/** Native `AudioPlaylist.add` expects a source record, not a bare URI string. */
function sourceOf(track: Track): { uri: string } {
  return { uri: track.localUri ?? track.uri };
}

/** Native playlist content last sent to the engine, to skip needless rebuilds. */
let playlistIds: string[] = [];
let playlistStopAtEnd = false;
let playlistLoop: AudioPlaylistLoopMode = 'none';
/** Status ticks during a programmatic rebuild are stale; ignore them briefly. */
let statusSuspendUntil = 0;

/** Fisher-Yates copy so callers keep their original array untouched. */
function shuffled<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export type PlayerStore = {
  /** The track currently assigned to the shared player. */
  track: Track | null;
  isPlaying: boolean;
  /** True while the audio player is waiting for data. */
  isBuffering: boolean;
  /** Current position in seconds. */
  currentTime: number;
  /** Duration in seconds. */
  duration: number;
  volume: number;
  isMuted: boolean;
  speed: number;
  repeatMode: RepeatMode;
  shuffleMode: ShuffleMode;
  /** Active sleep timer, or null when playback should run normally. */
  sleepTimer: SleepTimer | null;
  /** Live preferences mirrored from the settings store. */
  preferences: PlaybackPreferences;
  /** Track waiting for a "resume where you left off?" decision. */
  pendingResume: { track: Track; seconds: number } | null;
  /** Queue of tracks for auto-advance; empty until a queue is set. */
  queue: Track[];
  queueIndex: number;
  audioPlayer: AudioPlaylist | null;
  /** Bumped when a `didJustFinish` auto-advance has been scheduled (guards double-fires). */
  finishSignal: number;
  /** Last user-facing playback error, or null when playback is healthy. */
  playbackError: string | null;
  setAudioPlayer: (player: AudioPlaylist) => void;
  setSpeed: (rate: number) => void;
  cycleSpeed: () => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  setLockScreenMetadata: (track: Track | null) => void;
  play: (track: Track) => void;
  playAt: (index: number) => void;
  pause: () => void;
  togglePlay: () => void;
  next: () => void;
  previous: () => void;
  seekTo: (seconds: number) => void;
  seekBy: (seconds: number) => void;
  setQueue: (tracks: Track[], index?: number) => void;
  playNext: (track: Track) => void;
  addToQueue: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  moveQueueItem: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;
  /** Removes vault tracks from the pending queue. The playing track stays so it can finish. */
  pruneVaultQueue: () => void;
  toggleRepeat: () => void;
  toggleShuffle: () => void;
  /** Shuffles the current queue, keeping the playing track first. */
  shuffleQueue: () => void;
  /** Re-sends the current queue to the native playlist (used after a session restore). */
  refreshPlaylist: () => void;
  /** Starts, replaces or clears the sleep timer. */
  setSleepTimer: (timer: SleepTimer | null) => void;
  /** Clears the current playback error state. */
  clearPlaybackError: () => void;
  /** Called by the settings bridge whenever a playback preference changes. */
  setPlaybackPreferences: (preferences: Partial<PlaybackPreferences>) => void;
  /** Resolves a pending resume prompt. */
  confirmResume: (resume: boolean) => void;
  syncStatus: (status: AudioPlaylistStatus) => void;
  handleAppStateChange: (state: string) => void;
}

export const usePlayerStore = create<PlayerStore>((set, get) => {
  /** Applies notification preferences to the shared expo-audio player. */
  const activateLockScreen = (track: Track | null) => {
    const { audioPlayer, preferences } = get();
    if (!track || !audioPlayer || !preferences.notificationControls) return;
    const { showArtwork, showControls, showProgress } = preferences.notificationOptions;
    audioPlayer.setActiveForLockScreen(
      true,
      {
        title: track.title || 'Track',
        artist: track.artist || 'Unknown artist',
        albumTitle: track.album || undefined,
        artworkUrl: showArtwork ? (track.artworkUri ?? undefined) : undefined,
      },
      {
        showNextTrack: showControls,
        showPreviousTrack: showControls,
        showSeekBackward: false,
        showSeekForward: false,
        isLiveStream: !showProgress,
      },
    );
  };

  const deactivateLockScreenOnStop = () => {
    if (get().preferences.removeNotificationOnStop) {
      get().audioPlayer?.setActiveForLockScreen(false);
    }
  };

  /**
   * Second half of interruption handling. The OS stopped playback we did not
   * pause. Resume once, shortly after, and only when the preference allows it.
   */
  const resumeAfterInterruption = () => {
    interruptionTimer = null;
    if (!takeResumeWanted(interruption)) return;
    const state = get();
    if (!state.track || !state.preferences.continueAfterInterruption) {
      interruption.pending = false;
      return;
    }
    noteAutoResumeIntent(interruption);
    try {
      state.audioPlayer?.play();
      set({ isPlaying: true, playbackError: null });
    } catch (error) {
      console.warn('Audio resume after interruption failed', error);
      interruption.pending = false;
    }
  };

  /**
   * Makes the native playlist match the queue (or only the prefix up to the
   * current track when playback must stop at the end of it). A content change
   * rebuilds the playlist; an index-only change just skips. The playing track
   * always stays inside the playlist, so lock-screen next/previous work.
   */
  const syncPlaylistToQueue = (options: {
    queue: Track[];
    queueIndex: number;
    stopAtEnd: boolean;
    repeatMode: RepeatMode;
    position?: number;
    autoplay?: boolean;
  }): void => {
    const { audioPlayer } = get();
    if (!audioPlayer) return;
    const { queue, queueIndex, stopAtEnd, repeatMode } = options;
    if (queue.length === 0 || queueIndex < 0 || queueIndex >= queue.length) return;
    const sources = stopAtEnd ? queue.slice(0, queueIndex + 1) : queue;
    const ids = sources.map((track) => track.id);
    const loop = loopModeFor(repeatMode, stopAtEnd);
    const changed =
      ids.length !== playlistIds.length ||
      ids.some((id, i) => id !== playlistIds[i]) ||
      playlistStopAtEnd !== stopAtEnd;
    const position = options.position ?? 0;
    statusSuspendUntil = Date.now() + 200;
    try {
      let skipped = false;
      if (changed) {
        audioPlayer.clear();
        for (const track of sources) audioPlayer.add(sourceOf(track));
        playlistIds = ids;
        playlistStopAtEnd = stopAtEnd;
        audioPlayer.skipTo(queueIndex);
        skipped = true;
      } else if (audioPlayer.currentIndex !== queueIndex) {
        audioPlayer.skipTo(queueIndex);
        skipped = true;
      }
      if (options.position !== undefined && (position > 0 || !skipped)) {
        void audioPlayer.seekTo(position);
      }
      // Do not read `audioPlayer.loop`: its native getter runs on the JS thread
      // and throws a wrong-thread error. Track the applied loop mode locally.
      if (playlistLoop !== loop) {
        audioPlayer.loop = loop;
        playlistLoop = loop;
      }
      if (options.autoplay) audioPlayer.play();
    } catch (error) {
      console.warn('Playlist sync failed', error);
    }
  };

  const recordHistory = (trackId: string) => {
    if (get().preferences.playbackHistory) {
      runTracked('playback:recordHistory', useDbStore.getState().recordPlayback(trackId));
    }
  };

  return {
  track: null,
  isPlaying: false,
  isBuffering: false,
  currentTime: 0,
  duration: 0,
  volume: 1,
  isMuted: false,
  speed: 1,
  repeatMode: 'off',
  // New queues start randomized; the player shuffle toggle can turn this off.
  shuffleMode: 'on',
  sleepTimer: null,
  preferences: { ...DEFAULT_PLAYBACK_PREFERENCES, notificationOptions: { ...DEFAULT_PLAYBACK_PREFERENCES.notificationOptions } },
  pendingResume: null,
  queue: [],
  queueIndex: -1,
  audioPlayer: null,
  finishSignal: 0,
  playbackError: null,

  setAudioPlayer: (audioPlayer) => {
    // Apply persisted controls to a freshly created engine (e.g. after restore).
    const { volume, speed, isMuted } = get();
    audioPlayer.volume = volume;
    audioPlayer.muted = isMuted;
    audioPlayer.playbackRate = speed;
    playlistIds = [];
    playlistStopAtEnd = false;
    playlistLoop = 'none';
    set({ audioPlayer });
    // A restored session may already hold a queue before the engine exists.
    get().refreshPlaylist();
  },

  setSpeed: (rate) => {
    set({ speed: rate });
    const player = get().audioPlayer;
    if (player) player.playbackRate = rate;
  },

  cycleSpeed: () => {
    const { speed, setSpeed } = get();
    const index = PLAYBACK_SPEEDS.findIndex((value) => Math.abs(value - speed) < 0.01);
    const next = PLAYBACK_SPEEDS[(index + 1) % PLAYBACK_SPEEDS.length] ?? 1;
    setSpeed(next);
  },

  setVolume: (volume) => {
    const clamped = clamp(volume, 0, 1);
    set({ volume: clamped, isMuted: clamped === 0 });
    const player = get().audioPlayer;
    if (player) {
      player.volume = clamped;
      player.muted = clamped === 0;
    }
  },

  toggleMute: () => {
    const { audioPlayer, isMuted, volume } = get();
    const next = !isMuted;
    set({ isMuted: next });
    if (audioPlayer) audioPlayer.muted = next;
    // Restoring from a zero-volume mute needs an audible level.
    if (!next && volume === 0) get().setVolume(0.5);
  },

  setLockScreenMetadata: (track) => {
    const { audioPlayer } = get();
    if (!track || !audioPlayer || !get().preferences.notificationControls) return;
    const { showArtwork } = get().preferences.notificationOptions;
    audioPlayer.updateLockScreenMetadata({
      title: track.title || 'Track',
      artist: track.artist || 'Unknown artist',
      albumTitle: track.album || undefined,
      artworkUrl: showArtwork ? (track.artworkUri ?? undefined) : undefined,
    });
  },

  syncStatus: (status) => {
    // Status ticks emitted while a playlist rebuild runs describe a half-built
    // playlist; skip them and let the next real tick update the store.
    if (Date.now() < statusSuspendUntil) return;
    const state = get();
    const update: Partial<PlayerStore> = {};
    if (state.isPlaying !== status.playing) update.isPlaying = status.playing;
    if (state.isBuffering !== status.isBuffering) update.isBuffering = status.isBuffering;
    if (Math.abs(state.speed - status.playbackRate) > 0.001) update.speed = status.playbackRate;
    if (status.duration > 0 && Math.abs(state.duration - status.duration) > 0.05) {
      update.duration = status.duration;
    }
    if (state.playbackError && status.playing) update.playbackError = null;

    // The native playlist moved to another item: a lock-screen next/previous
    // press or native auto-advance. Adopt that track so the UI follows it.
    let adopted: Track | null = null;
    if (
      state.track !== null &&
      state.queue.length > 0 &&
      status.currentIndex >= 0 &&
      status.currentIndex < state.queue.length &&
      status.currentIndex !== state.queueIndex
    ) {
      const candidate = state.queue[status.currentIndex];
      if (candidate && candidate.id !== state.track.id) {
        adopted = candidate;
        const atEnd = state.duration > 0 && state.currentTime >= state.duration - 1.5;
        if (atEnd) clearPersistedProgress(state.track.id);
        else persistProgress(state.track.id, state.currentTime, true);
        lastPersisted = null;
        resumeGuard = null;
        update.track = candidate;
        update.queueIndex = status.currentIndex;
        update.currentTime = 0;
        update.duration = candidate.durationMs / 1000;
        update.playbackError = null;
      }
    }

    if (status.didJustFinish) {
      interruptionPausedBySystem = false;
    } else if (interruptionPausedBySystem && status.playing) {
      interruptionPausedBySystem = false;
      wasPlayingBeforeBackground = false;
    }

    // A stop we never asked for means the system took the audio session.
    if (status.playing) {
      noteEnginePlaying(interruption);
    } else if (
      isSystemStop(
        interruption,
        {
          enginePlaying: status.playing,
          buffering: status.isBuffering,
          justFinished: status.didJustFinish,
          hasMedia: Boolean(state.track),
        },
        state.isPlaying,
      ) &&
      noteSystemStop(interruption)
    ) {
      update.isPlaying = false;
      clearInterruptionTimer();
      interruptionTimer = setTimeout(resumeAfterInterruption, RESUME_DELAY_MS);
    }

    const trackId = (adopted ?? state.track)?.id ?? null;
    if (status.didJustFinish) resumeGuard = null;
    const waitingForResume =
      !status.didJustFinish &&
      trackId != null &&
      resumeGuard?.trackId === trackId &&
      status.currentTime < resumeGuard.target - 2;
    if (!adopted && !waitingForResume && state.currentTime !== status.currentTime) {
      update.currentTime = status.currentTime;
    }

    // The playlist reached its end (last track, or a stop-at-end prefix).
    if (status.didJustFinish && state.track && state.finishSignal === 0) {
      update.finishSignal = 1;
      update.isPlaying = false;
      if (state.sleepTimer?.kind === 'track') update.sleepTimer = null;
    } else if (!status.didJustFinish && state.finishSignal !== 0) {
      update.finishSignal = 0;
    }

    if (Object.keys(update).length > 0) set(update);

    // Track real playback time for the Playtime page.
    if (trackId) {
      usePlaytimeStore.getState().recordSample('music', status.currentTime, status.playing);
    }

    // Keep a resumable position without hammering SQLite on every status tick.
    if (status.didJustFinish && state.track) {
      clearPersistedProgress(state.track.id);
      if (state.finishSignal === 0) {
        state.audioPlayer?.pause();
        deactivateLockScreenOnStop();
      }
    } else if (!waitingForResume && !adopted && status.playing && state.track && status.duration > 0) {
      if (resumeGuard?.trackId === trackId) resumeGuard = null;
      persistProgress(state.track.id, status.currentTime);
    }

    // Refresh the lock-screen metadata and history when the track changes.
    if (adopted) {
      lastTrackId = adopted.id;
      activateLockScreen(adopted);
      if (status.playing) recordHistory(adopted.id);
    } else if (trackId && trackId !== lastTrackId) {
      lastTrackId = trackId;
      state.setLockScreenMetadata(state.track);
    }
  },

  play: (track) => {
    const { audioPlayer, preferences, track: current, currentTime } = get();
    clearInterruptionResumeFlags();
    clearInterruptionTimer();
    notePlayIntent(interruption);
    if (current && current.id !== track.id) {
      persistProgress(current.id, currentTime, true);
    }

    // The playing track must always be in the queue. A track that is not in
    // the queue yet goes right after the current one (or becomes the queue).
    let { queue, queueIndex } = get();
    let index = queue.findIndex((item) => item.id === track.id);
    if (queue.length === 0) {
      queue = [track];
      index = 0;
    } else if (index === -1) {
      const insertAt = Math.min(Math.max(queueIndex + 1, 0), queue.length);
      queue = [...queue.slice(0, insertAt), track, ...queue.slice(insertAt)];
      index = insertAt;
    }

    const durationSeconds = track.durationMs / 1000;
    const saved = preferences.rememberPosition
      ? (useDbStore.getState().playbackPositions[track.id] ?? 0)
      : 0;
    const resumable = saved > 5 && (durationSeconds <= 0 || saved < durationSeconds - 10);
    const canResume = preferences.resumeBehavior !== 'never' && resumable;
    const askResume = canResume && preferences.resumeBehavior === 'ask';
    const resumeAt = canResume && !askResume ? saved : 0;

    lastPersisted = { trackId: track.id, seconds: resumeAt };
    resumeGuard = resumeAt > 0 ? { trackId: track.id, target: resumeAt } : null;

    set({
      track,
      queue,
      queueIndex: index,
      isPlaying: !askResume,
      currentTime: resumeAt,
      duration: durationSeconds,
      pendingResume: askResume ? { track, seconds: saved } : null,
      playbackError: null,
      finishSignal: 0,
    });
    activateLockScreen(track);
    lastTrackId = track.id;
    syncPlaylistToQueue({
      queue,
      queueIndex: index,
      stopAtEnd: stopAtEndActive(get()),
      repeatMode: get().repeatMode,
      position: resumeAt,
      autoplay: !askResume,
    });

    if (askResume) {
      // Wait for the registered prompt before starting playback.
      audioPlayer?.pause();
      const prompt = resumePromptHandler ?? (async () => true);
      void prompt(track, saved)
        .then((resume) => get().confirmResume(resume))
        .catch((error: unknown) => {
          reportError('playback:resumePrompt', error);
          get().confirmResume(true);
        });
      return;
    }

    recordHistory(track.id);
  },

  confirmResume: (resume) => {
    const pending = get().pendingResume;
    const player = get().audioPlayer;
    if (!pending || !player) return;
    notePlayIntent(interruption);
    const target = resume ? pending.seconds : 0;
    lastPersisted = { trackId: pending.track.id, seconds: target };
    if (resume) get().seekTo(target);
    else {
      resumeGuard = null;
      set({ currentTime: 0 });
      void player.seekTo(0);
    }
    set({ pendingResume: null, isPlaying: true, finishSignal: 0 });
    player.play();
    recordHistory(pending.track.id);
  },

  playAt: (index) => {
    const { queue, play: playTrack } = get();
    const target = queue[index];
    if (!target) return;
    set({ queueIndex: index });
    playTrack(target);
  },

  pause: () => {
    const { audioPlayer, track, currentTime } = get();
    persistProgress(track?.id, currentTime, true);
    clearInterruptionResumeFlags();
    clearInterruptionTimer();
    noteUserPause(interruption);
    set({ isPlaying: false });
    audioPlayer?.pause();
    deactivateLockScreenOnStop();
  },

  clearPlaybackError: () => set({ playbackError: null }),

  togglePlay: () => {
    const { audioPlayer, isPlaying, track, currentTime, queue, queueIndex, finishSignal } = get();
    if (isPlaying) {
      persistProgress(track?.id, currentTime, true);
      clearInterruptionResumeFlags();
      clearInterruptionTimer();
      noteUserPause(interruption);
      set({ isPlaying: false });
      audioPlayer?.pause();
      deactivateLockScreenOnStop();
      return;
    }
    clearInterruptionResumeFlags();
    notePlayIntent(interruption);
    // After a finish the playlist sits at the end, so resume restarts the track.
    const startAt = finishSignal !== 0 ? 0 : currentTime;
    set({ isPlaying: true, playbackError: null, finishSignal: 0, currentTime: startAt });
    activateLockScreen(track);
    if (track && queue.length > 0 && queueIndex >= 0) {
      syncPlaylistToQueue({
        queue,
        queueIndex,
        stopAtEnd: stopAtEndActive(get()),
        repeatMode: get().repeatMode,
        position: startAt,
        autoplay: true,
      });
    } else {
      try {
        audioPlayer?.play();
      } catch (error) {
        console.warn('Audio play failed', error);
        set({ isPlaying: false, playbackError: 'Playback could not be started.' });
      }
    }
  },

  next: () => {
    const { audioPlayer, queue, queueIndex, repeatMode, track: current, currentTime, finishSignal } = get();
    // A finished track is cleared by syncStatus; manual skips keep their position.
    if (finishSignal === 0) persistProgress(current?.id, currentTime, true);
    lastPersisted = null;
    resumeGuard = null;
    let targetIndex = queueIndex + 1;
    if (targetIndex >= queue.length) {
      targetIndex = repeatMode === 'all' && queue.length > 0 ? 0 : -1;
    }
    const target = targetIndex >= 0 ? queue[targetIndex] : undefined;
    if (target && targetIndex >= 0) {
      set({
        track: target,
        queueIndex: targetIndex,
        isPlaying: true,
        currentTime: 0,
        duration: target.durationMs / 1000,
        playbackError: null,
        finishSignal: 0,
      });
      activateLockScreen(target);
      notePlayIntent(interruption);
      lastTrackId = target.id;
      syncPlaylistToQueue({
        queue,
        queueIndex: targetIndex,
        stopAtEnd: stopAtEndActive(get()),
        repeatMode,
        position: 0,
        autoplay: true,
      });
      recordHistory(target.id);
    } else if (repeatMode === 'one') {
      audioPlayer?.seekTo(0);
      audioPlayer?.play();
      set({ isPlaying: true, currentTime: 0, finishSignal: 0 });
    } else {
      set({ isPlaying: false });
      audioPlayer?.pause();
    }
  },

  previous: () => {
    const { audioPlayer, queue, queueIndex, repeatMode, currentTime, track: current } = get();
    if (currentTime > 3) {
      persistProgress(current?.id, 0, true);
      audioPlayer?.seekTo(0);
      set({ currentTime: 0 });
      return;
    }
    persistProgress(current?.id, currentTime, true);
    lastPersisted = null;
    resumeGuard = null;
    if (queueIndex > 0) {
      const targetIndex = queueIndex - 1;
      const target = queue[targetIndex];
      set({
        track: target,
        queueIndex: targetIndex,
        isPlaying: true,
        currentTime: 0,
        duration: target.durationMs / 1000,
        playbackError: null,
        finishSignal: 0,
      });
      activateLockScreen(target);
      notePlayIntent(interruption);
      lastTrackId = target.id;
      syncPlaylistToQueue({
        queue,
        queueIndex: targetIndex,
        stopAtEnd: stopAtEndActive(get()),
        repeatMode,
        position: 0,
        autoplay: true,
      });
      recordHistory(target.id);
    } else {
      audioPlayer?.seekTo(0);
      set({ currentTime: 0 });
    }
  },

  seekTo: (seconds) => {
    const { audioPlayer, track } = get();
    const target = Math.max(0, seconds);
    resumeGuard = track ? { trackId: track.id, target } : null;
    set({ currentTime: target });
    void audioPlayer?.seekTo(target);
  },

  seekBy: (seconds) => get().seekTo(get().currentTime + seconds),

  setQueue: (tracks, index = 0) => {
    const { shuffleMode, audioPlayer, track: current } = get();
    if (tracks.length === 0) {
      dropShuffleCopy();
      // The playing track always stays in the queue, so an empty list never
      // leaves playback without a queue.
      if (current) {
        set({ queue: [current], queueIndex: 0 });
        syncPlaylistToQueue({
          queue: [current],
          queueIndex: 0,
          stopAtEnd: stopAtEndActive(get()),
          repeatMode: get().repeatMode,
          position: get().currentTime,
          autoplay: get().isPlaying,
        });
        return;
      }
      audioPlayer?.clear();
      playlistIds = [];
      playlistStopAtEnd = false;
      set({ queue: [], queueIndex: -1 });
      return;
    }
    const safeIndex = Math.min(Math.max(index, 0), tracks.length - 1);
    if (shuffleMode !== 'on' || tracks.length < 2) {
      dropShuffleCopy();
      set({ queue: tracks, queueIndex: safeIndex });
      syncPlaylistToQueue({
        queue: tracks,
        queueIndex: safeIndex,
        stopAtEnd: stopAtEndActive(get()),
        repeatMode: get().repeatMode,
        position: 0,
        autoplay: false,
      });
      return;
    }
    // Remember the requested order so shuffle-off can restore it (fix-list M3).
    preShuffleQueue = { queue: tracks, index: safeIndex };
    // Keep the requested track first, shuffle everything after it.
    const selected = tracks[safeIndex] ?? tracks[0];
    const rest = shuffled(tracks.filter((_, i) => i !== safeIndex));
    const nextQueue = [selected, ...rest];
    set({ queue: nextQueue, queueIndex: 0 });
    syncPlaylistToQueue({
      queue: nextQueue,
      queueIndex: 0,
      stopAtEnd: stopAtEndActive(get()),
      repeatMode: get().repeatMode,
      position: 0,
      autoplay: false,
    });
  },

  playNext: (track) => {
    dropShuffleCopy();
    const { audioPlayer, queue, queueIndex, track: current } = get();
    if (!current) {
      set({ queue: [track], queueIndex: 0 });
      get().play(track);
      return;
    }
    const insertAt = Math.max(0, queueIndex + 1);
    const nextQueue = [...queue.slice(0, insertAt), track, ...queue.slice(insertAt)];
    set({ queue: nextQueue });
    syncPlaylistToQueue({
      queue: nextQueue,
      queueIndex,
      stopAtEnd: stopAtEndActive(get()),
      repeatMode: get().repeatMode,
      position: get().currentTime,
      autoplay: get().isPlaying && Boolean(audioPlayer),
    });
  },

  addToQueue: (track) => {
    dropShuffleCopy();
    const { queue, track: current } = get();
    if (!current) {
      set({ queue: [track], queueIndex: 0 });
      get().play(track);
      return;
    }
    const nextQueue = [...queue, track];
    set({ queue: nextQueue });
    syncPlaylistToQueue({
      queue: nextQueue,
      queueIndex: get().queueIndex,
      stopAtEnd: stopAtEndActive(get()),
      repeatMode: get().repeatMode,
      position: get().currentTime,
      autoplay: get().isPlaying,
    });
  },

  removeFromQueue: (index) => {
    dropShuffleCopy();
    const { audioPlayer, queue, queueIndex, isPlaying, track, currentTime, repeatMode } = get();
    if (index < 0 || index >= queue.length) return;
    const wasCurrent = index === queueIndex;
    if (wasCurrent) persistProgress(track?.id, currentTime, true);
    const nextQueue = queue.filter((_, i) => i !== index);
    if (wasCurrent) {
      resumeGuard = null;
      const nextTrack = index < nextQueue.length ? nextQueue[index] : undefined;
      if (nextTrack) {
        lastPersisted = null;
        set({
          queue: nextQueue,
          track: nextTrack,
          queueIndex: index,
          isPlaying,
          currentTime: 0,
          duration: nextTrack.durationMs / 1000,
          playbackError: null,
          finishSignal: 0,
        });
        activateLockScreen(nextTrack);
        lastTrackId = nextTrack.id;
        if (isPlaying) notePlayIntent(interruption);
        syncPlaylistToQueue({
          queue: nextQueue,
          queueIndex: index,
          stopAtEnd: stopAtEndActive(get()),
          repeatMode,
          position: 0,
          autoplay: isPlaying,
        });
      } else {
        // The last current track was removed: nothing is playing any more.
        lastPersisted = null;
        if (nextQueue.length === 0) {
          playlistIds = [];
          playlistStopAtEnd = false;
          audioPlayer?.clear();
        } else {
          audioPlayer?.pause();
        }
        deactivateLockScreenOnStop();
        set({
          queue: nextQueue,
          track: null,
          queueIndex: -1,
          isPlaying: false,
          currentTime: 0,
          duration: 0,
          playbackError: null,
          finishSignal: 0,
        });
      }
      return;
    }
    const nextIndex = index < queueIndex ? queueIndex - 1 : queueIndex;
    set({ queue: nextQueue, queueIndex: nextIndex });
    syncPlaylistToQueue({
      queue: nextQueue,
      queueIndex: nextIndex,
      stopAtEnd: stopAtEndActive(get()),
      repeatMode,
      position: currentTime,
      autoplay: isPlaying,
    });
  },

  moveQueueItem: (fromIndex, toIndex) => {
    dropShuffleCopy();
    const { queue, queueIndex, currentTime, isPlaying, repeatMode } = get();
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= queue.length ||
      toIndex >= queue.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    const nextQueue = [...queue];
    const [item] = nextQueue.splice(fromIndex, 1);
    nextQueue.splice(toIndex, 0, item);

    let nextIndex = queueIndex;
    if (queueIndex === fromIndex) nextIndex = toIndex;
    else if (fromIndex < queueIndex && toIndex >= queueIndex) nextIndex = queueIndex - 1;
    else if (fromIndex > queueIndex && toIndex <= queueIndex) nextIndex = queueIndex + 1;

    set({ queue: nextQueue, queueIndex: nextIndex });
    syncPlaylistToQueue({
      queue: nextQueue,
      queueIndex: nextIndex,
      stopAtEnd: stopAtEndActive(get()),
      repeatMode,
      position: currentTime,
      autoplay: isPlaying,
    });
  },

  clearQueue: () => {
    dropShuffleCopy();
    const { audioPlayer, track, currentTime } = get();
    persistProgress(track?.id, currentTime, true);
    resumeGuard = null;
    clearInterruptionResumeFlags();
    clearInterruptionTimer();
    noteUserPause(interruption);
    audioPlayer?.pause();
    audioPlayer?.clear();
    playlistIds = [];
    playlistStopAtEnd = false;
    deactivateLockScreenOnStop();
    set({
      queue: [],
      queueIndex: -1,
      track: null,
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      playbackError: null,
      finishSignal: 0,
    });
  },

  pruneVaultQueue: () => {
    dropShuffleCopy();
    const state = get();
    if (state.queue.length === 0) return;
    const publicIds = new Set(useDbStore.getState().publicTracks.map((track) => track.id));
    const kept: Track[] = [];
    let nextIndex = -1;
    state.queue.forEach((track, index) => {
      const isCurrent = index === state.queueIndex || track.id === state.track?.id;
      if (publicIds.has(track.id) || isCurrent) {
        if (index === state.queueIndex) nextIndex = kept.length;
        kept.push(track);
      }
    });
    if (nextIndex === -1 && state.track && kept.some((track) => track.id === state.track?.id)) {
      nextIndex = kept.findIndex((track) => track.id === state.track?.id);
    }
    set({ queue: kept, queueIndex: nextIndex });
    if (kept.length > 0 && nextIndex >= 0) {
      syncPlaylistToQueue({
        queue: kept,
        queueIndex: nextIndex,
        stopAtEnd: stopAtEndActive(get()),
        repeatMode: get().repeatMode,
        position: get().currentTime,
        autoplay: get().isPlaying,
      });
    }
  },

  toggleRepeat: () => {
    const { repeatMode } = get();
    const next: RepeatMode = repeatMode === 'off' ? 'one' : repeatMode === 'one' ? 'all' : 'off';
    set({ repeatMode: next });
    const state = get();
    if (state.track && state.queue.length > 0 && state.queueIndex >= 0) {
      syncPlaylistToQueue({
        queue: state.queue,
        queueIndex: state.queueIndex,
        stopAtEnd: stopAtEndActive(state),
        repeatMode: next,
      });
    }
  },

  setSleepTimer: (timer) => {
    clearSleepTimeout();
    if (timer?.kind === 'duration') {
      sleepTimeout = setTimeout(
        () => {
          sleepTimeout = null;
          set({ sleepTimer: null });
          get().pause();
        },
        Math.max(0, timer.minutes) * 60_000,
      );
    }
    const before = stopAtEndActive(get());
    set({ sleepTimer: timer });
    if (before !== stopAtEndActive(get())) get().refreshPlaylist();
  },

  toggleShuffle: () => {
    const { shuffleMode, queue, queueIndex, track, currentTime, isPlaying, repeatMode } = get();
    const next: ShuffleMode = shuffleMode === 'off' ? 'on' : 'off';
    if (next === 'off') {
      // Restore the exact pre-shuffle order and drop the saved copy. The index
      // must follow the track that is playing now, not the one that was
      // current when shuffle was turned on (the user may have skipped ahead).
      const original = preShuffleQueue;
      dropShuffleCopy();
      if (!original) {
        set({ shuffleMode: next });
      } else {
        const currentId = track?.id ?? queue[queueIndex]?.id;
        const restoredIndex =
          original.queue.findIndex((item) => item.id === currentId);
        const restoredQueueIndex =
          restoredIndex >= 0
            ? restoredIndex
            : Math.min(Math.max(original.index, 0), Math.max(0, original.queue.length - 1));
        set({
          shuffleMode: next,
          queue: original.queue,
          queueIndex: restoredQueueIndex,
        });
        syncPlaylistToQueue({
          queue: original.queue,
          queueIndex: restoredQueueIndex,
          stopAtEnd: stopAtEndActive(get()),
          repeatMode,
          position: currentTime,
          autoplay: isPlaying,
        });
      }
      return;
    }
    preShuffleQueue = { queue: [...queue], index: queueIndex };
    const playing = track ?? queue[queueIndex] ?? null;
    const remaining = shuffled(
      queue.filter((item, i) => i !== queueIndex && (!playing || item.id !== playing.id)),
    );
    const reordered = playing ? [playing, ...remaining] : remaining;
    const reorderedIndex = playing ? 0 : -1;
    set({ shuffleMode: next, queue: reordered, queueIndex: reorderedIndex });
    syncPlaylistToQueue({
      queue: reordered,
      queueIndex: reorderedIndex,
      stopAtEnd: stopAtEndActive(get()),
      repeatMode,
      position: currentTime,
      autoplay: isPlaying,
    });
  },

  shuffleQueue: () => {
    const { shuffleMode, queue, queueIndex, track, currentTime, isPlaying, repeatMode } = get();
    if (queue.length < 2) {
      if (shuffleMode !== 'on') set({ shuffleMode: 'on' });
      return;
    }
    // Keep the original order once, so shuffle-off can still restore it.
    if (!preShuffleQueue) preShuffleQueue = { queue: [...queue], index: queueIndex };
    const playing = track ?? queue[queueIndex] ?? null;
    const remaining = shuffled(
      queue.filter((item, i) => i !== queueIndex && (!playing || item.id !== playing.id)),
    );
    const reordered = playing ? [playing, ...remaining] : remaining;
    const reorderedIndex = playing ? 0 : -1;
    set({ shuffleMode: 'on', queue: reordered, queueIndex: reorderedIndex });
    syncPlaylistToQueue({
      queue: reordered,
      queueIndex: reorderedIndex,
      stopAtEnd: stopAtEndActive(get()),
      repeatMode,
      position: currentTime,
      autoplay: isPlaying,
    });
  },

  refreshPlaylist: () => {
    const state = get();
    if (!state.audioPlayer || !state.track || state.queue.length === 0 || state.queueIndex < 0) return;
    syncPlaylistToQueue({
      queue: state.queue,
      queueIndex: state.queueIndex,
      stopAtEnd: stopAtEndActive(state),
      repeatMode: state.repeatMode,
      position: state.currentTime,
      autoplay: state.isPlaying,
    });
  },

  setPlaybackPreferences: (preferences) => {
    const previous = get().preferences;
    const stopBefore = stopAtEndActive(get());
    const next: PlaybackPreferences = {
      ...previous,
      ...preferences,
      notificationOptions: {
        ...previous.notificationOptions,
        ...preferences.notificationOptions,
      },
    };
    set({ preferences: next });
    if (stopBefore !== stopAtEndActive(get())) get().refreshPlaylist();
    if (!next.notificationControls) {
      get().audioPlayer?.setActiveForLockScreen(false);
    } else if (get().track) {
      activateLockScreen(get().track);
    }
  },

  handleAppStateChange: (appState) => {
    const state = get();
    if (appState === 'active') {
      // Coming back from a call or another app: finish the interruption here
      // instead of waiting for the retry timer.
      if (interruption.pending) {
        clearInterruptionTimer();
        resumeAfterInterruption();
        return;
      }
      if (wasPlayingBeforeBackground && !state.isPlaying && state.track) {
        if (state.preferences.continueAfterInterruption) {
          try {
            state.audioPlayer?.play();
            set({ isPlaying: true, playbackError: null });
            wasPlayingBeforeBackground = false;
          } catch (error) {
            console.warn('Audio resume after foreground failed', error);
          }
        } else {
          wasPlayingBeforeBackground = false;
        }
      }
      return;
    }
    if (appState === 'background' || appState === 'inactive') {
      // Remembered here so a foreground return can resume only this case.
      wasPlayingBeforeBackground = state.isPlaying;
      if (state.track) persistProgress(state.track.id, state.currentTime, true);
      // The OS may kill the process next, before the debounced session write
      // fires, so snapshot the session synchronously on the way out (fix-list M5).
      writePlayerSession({
        trackId: state.track?.id ?? null,
        queueIds: state.queue.map((track) => track.id),
        queueIndex: state.queueIndex,
        volume: state.volume,
        speed: state.speed,
        repeatMode: state.repeatMode,
        shuffleMode: state.shuffleMode,
        sleepTimer: state.sleepTimer,
        savedAt: Date.now(),
      });
    }
  },
  };
});

/** The global player facade: zustand state + the shared `expo-audio` engine. */
export function usePlayer() {
  const { player, status } = useAppAudio();
  const setAudioPlayer = usePlayerStore((s) => s.setAudioPlayer);
  const syncStatus = usePlayerStore((s) => s.syncStatus);
  const handleAppStateChange = usePlayerStore((s) => s.handleAppStateChange);

  useEffect(() => {
    setAudioPlayer(player);
  }, [player, setAudioPlayer]);

  useEffect(() => {
    syncStatus(status);
  }, [status, syncStatus]);

  useEffect(
    () => registerAppStateHandler(AppStatePhase.player, 'player', handleAppStateChange),
    [handleAppStateChange],
  );

  return usePlayerStore();
}

let sessionUnsubscribe: (() => void) | null = null;
let sessionTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleSessionWrite(): void {
  if (sessionTimer) clearTimeout(sessionTimer);
  sessionTimer = setTimeout(() => {
    sessionTimer = null;
    const state = usePlayerStore.getState();
    writePlayerSession({
      trackId: state.track?.id ?? null,
      queueIds: state.queue.map((track) => track.id),
      queueIndex: state.queueIndex,
      volume: state.volume,
      speed: state.speed,
      repeatMode: state.repeatMode,
      shuffleMode: state.shuffleMode,
      sleepTimer: state.sleepTimer,
      savedAt: Date.now(),
    });
  }, 500);
}

/** Starts persisting session changes. Mount once from the root layout. */
export function startSessionPersistence(): () => void {
  if (sessionUnsubscribe) return sessionUnsubscribe;
  sessionUnsubscribe = usePlayerStore.subscribe((state, previous) => {
    if (
      state.track !== previous.track ||
      state.queue !== previous.queue ||
      state.queueIndex !== previous.queueIndex ||
      state.volume !== previous.volume ||
      state.speed !== previous.speed ||
      state.repeatMode !== previous.repeatMode ||
      state.shuffleMode !== previous.shuffleMode ||
      state.sleepTimer !== previous.sleepTimer
    ) {
      scheduleSessionWrite();
    }
  });
  return () => {
    sessionUnsubscribe?.();
    sessionUnsubscribe = null;
  };
}

/**
 * Rebuilds the session after a kill/relaunch. Playback always starts paused:
 * the user resumes explicitly, and the duration sleep timer is not restarted
 * so relaunching cannot immediately pause a fresh session.
 */
export async function restorePlayerSession(): Promise<void> {
  const session = readPlayerSession();
  if (!session) return;
  const current = usePlayerStore.getState();
  if (current.track || current.queue.length > 0) return;

  if (!useDbStore.getState().isLoaded) await useDbStore.getState().load();
  const byId = new Map(useDbStore.getState().tracks.map((track) => [track.id, track]));
  const queue = session.queueIds
    .map((id) => byId.get(id))
    .filter((track): track is Track => track !== undefined);
  const track = (session.trackId ? byId.get(session.trackId) : undefined) ?? queue[0] ?? null;
  if (!track) return;

  dropShuffleCopy();
  const queueIndex = Math.min(Math.max(session.queueIndex, 0), Math.max(0, queue.length - 1));
  const volume = clamp(session.volume, 0, 1);
  const speed = clamp(session.speed, 0.25, 4);
  usePlayerStore.setState({
    track,
    queue,
    queueIndex,
    volume,
    isMuted: volume === 0,
    speed,
    repeatMode: session.repeatMode,
    shuffleMode: session.shuffleMode,
    // A duration timer would never fire after restore (no timeout is armed),
    // so drop it instead of showing a timer that does nothing. A
    // stop-after-this-track timer still works because it fires on track end.
    sleepTimer: session.sleepTimer?.kind === 'duration' ? null : session.sleepTimer,
    isPlaying: false,
    currentTime: 0,
    duration: track.durationMs / 1000,
    playbackError: null,
  });

  const { audioPlayer, isMuted } = usePlayerStore.getState();
  if (audioPlayer) {
    audioPlayer.volume = volume;
    audioPlayer.muted = isMuted;
    audioPlayer.playbackRate = speed;
  }
  playlistIds = [];
  playlistStopAtEnd = false;
  playlistLoop = 'none';
  usePlayerStore.getState().refreshPlaylist();
}
