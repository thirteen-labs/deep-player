# Playback and stores

## Overview

`src/stores/player-store.ts` is the single playback state machine and owns the shared `expo-audio` playlist engine through `src/lib/audio/player.ts`. Other files in `src/stores/` are small UI, preference, and progress stores. `src/components/player-engine.tsx` mounts the player once from the root layout; screens read and call the store instead of creating audio players.

## Key files

| File | Owns |
|---|---|
| `src/stores/player-store.ts` | Queue, transport state, resume rules, lock screen controls, sleep timer, preferences, session restore and persistence |
| `src/lib/audio/player.ts` | `useAppAudio`: wraps `useAudioPlaylist` and `useAudioPlaylistStatus` |
| `src/lib/audio/interruption.ts` | Interruption ledger, grace window, auto resume limits |
| `src/lib/audio/init.ts` | Startup audio session before settings hydrate |
| `src/components/player-engine.tsx` | Root mounted host for `usePlayer()` |
| `src/lib/storage/player-session.ts` | MMKV snapshot of queue and playback controls |
| `src/lib/lifecycle/app-state.ts` | Ordered `AppState` handler coordinator and phases |
| `src/stores/scan-progress-store.ts` | Scan progress state and throttled system notification mirror |

## Conventions

- Use one shared audio player. `PlayerEngine` mounts once from the root layout; never create another player inside a screen.
- Keep the queue and native playlist in sync through `syncPlaylistToQueue`. The native engine can advance or change tracks from lock screen controls, so `syncStatus` adopts `currentIndex` and records history.
- Pass sources to `AudioPlaylist.add` as `{ uri }` records through `sourceOf`, preferring `localUri` over `uri`.
- Persist progress to SQLite at most every 5 seconds, plus forced on pause, track switch, background, and clear. Record history with `recordPlayback` only when `playbackHistory` is enabled.
- Playback preferences arrive from `SettingsRuntime` through `setPlaybackPreferences`. Defaults live in `DEFAULT_PLAYBACK_PREFERENCES`; do not persist them a second time in the player store.
- Register `AppState` work through `registerAppStateHandler` and `AppStatePhase`. Do not add separate `AppState` listeners.
- The resume prompt handler is registered by the settings runtime through `registerResumePrompt`. Session restore runs from the root layout and always starts paused.
- Use `runTracked` for fire and forget database writes so failures keep a stable scope in logs.

## Gotchas

- `expo-audio` emits no interruption event. A system stop is inferred from status ticks with the interruption ledger: 1500 ms grace after play intent, one auto resume per episode, user pauses never resume, and auto resume requires `continueAfterInterruption`.
- Do not read `audioPlayer.loop`. Its native getter can throw a wrong thread error, so the store tracks the applied loop mode locally.
- Status ticks during a playlist rebuild are stale. `statusSuspendUntil` ignores them for 200 ms; keep that guard when changing queue sync.
- A start or seek can emit early progress ticks before the engine lands on the target. `resumeGuard` suppresses those updates until the position is close.
- The pre shuffle queue is kept outside state so turning shuffle off restores the original order at the currently playing track. Drop it whenever the queue changes.
- On background or inactive, the store writes the session synchronously because the OS can kill the process before the debounced write fires.
- `pruneVaultQueue` removes vault tracks from the pending queue but keeps the current track so it can finish.
- A restored duration sleep timer is dropped because no timeout is armed after relaunch. A stop after current track timer still works.
- Resume prompt fails open: if the registered prompt throws, `confirmResume(true)` runs with a scoped error log.

## Related specs

- [Audio effects spec](../../docs/specs/0003-audio-effects.md)

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
