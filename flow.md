# Deep Player — How the App Works

Deep Player is a local-first music + video player for Android/iOS (Expo SDK 58 /
React Native 0.88 / React 19, TypeScript `strict`, Expo Router typed routes,
React Compiler enabled). There is no server and no account: the device media
library is scanned into a local SQLite database, and everything after that —
browsing, search, playlists, playback resume — reads from that database.

## The stack

| Layer | Choice |
|---|---|
| UI | React Native + NativeWind 5 / Tailwind 4 (`global.css`, `metro.config.js`), FlashList |
| Navigation | Expo Router — every file in `src/app/` is a screen |
| State | Zustand stores; presentation state vs. media state are kept separate (below) |
| Durable store | `expo-sqlite`, database `deep-player.db`, WAL mode |
| Hot cache | MMKV for small synchronous values (settings, playback resume mirror) |
| Media APIs | `expo-media-library` (scan), `expo-audio` (music), `expo-video` (video), `expo-image` (artwork) |
| Tag reading | `@obsidian_north/nexa-metadata` (native MediaStore/AVFoundation tag reads) |
| Images | `expo-image`; optional `react-native-image-colors` loaded lazily, never at import time |
| Validation | Zod on persisted blobs; a bad/old blob falls back to defaults |

Key rule from `AGENTS.md`: SQLite is the durable store, MMKV mirrors hot
values for synchronous reads, and all multi-table DB work is serialized through
`enqueueDbTask` (`src/lib/db/queue.ts`) so a scan and a library load can never
overlap.

## Boot sequence (`src/app/_layout.tsx`)

`RootLayout` is the front door. Nothing renders real screens until hydration
gates pass; until then a `LoadingOverlay` ("Preparing your library…") covers
the splash.

```mermaid
flowchart TD
  A[RootLayout mounts] --> B[Leftover providers / persistence mounts]
  B --> C{Settings, font-scale, theme, fonts hydrated?}
  C -->|no| D[LoadingOverlay + AnimatedSplashOverlay held]
  C -->|yes| E[AppLockGate renders Stack]
  E --> F[index.tsx Redirect to /folders]
  F --> G[(tabs) layout: floating tab bar + ContinueWatchingFab]
```

What mounts at the root, and why:

- **`SQLiteProvider`** for the *theme* database (`THEME_DB_NAME`,
  `initThemeDb`) — separate from the main library DB, which is opened lazily
  via `getDb()` in `src/lib/db/schema.ts` (single cached handle, WAL).
- **Persistence components** that rehydrate stores from disk:
  `ThemePersistence`, `FontSizePersistence`, `LayoutPersistence`,
  `EqualizerPersistence`.
- **`SettingsRuntime`** — the *only* native bridge for settings screens
  (screens never call native modules directly). It also owns automatic
  rescans and library reloads when folder settings change (see Scanning).
- **`LibraryCacheWarmer`** — triggers the first `load()` and warms the offline
  file cache in the background (see Cache warming).
- **`PermissionRequests`** — requests any missing runtime permissions once on
  open (`src/lib/permissions.ts`).
- **`PlayerEngine`** — root-mounted audio engine binding the player store to
  `expo-audio`, so music keeps playing across navigation.
- **`initAudioSession()`** runs once settings hydration settles (failure only
  warns; it never blocks the UI).
- Fonts: Inter Regular/Medium/SemiBold/Bold via `useFonts`; a font error
  falls back to the system font instead of blocking.
- **`AppLockGate`** wraps the `Stack`: if app-lock is on, the whole app sits
  behind the lock before any screen is reachable.
- Root overlays: `ScanProgressModal` (global scan progress — scans can start
  from startup, resume, or manual rescan, so progress can't live in one
  screen), `SortSheetHost`, `TrackSheetHost`, `DebugOverlay`.

### Route graph

```text
/                        → Redirect to /folders
(tabs)/_layout           → floating frosted tab bar + ContinueWatchingFab
├── /folders             → folder sections + SmartListsSection (initial tab)
├── /music               → inner sections: songs | playlists | albums | artists | favorites
├── /videos              → scopes: all | folders | … (VideoBrowser)
└── /user                → profile tab
/search                  → universal search (modal-ish stack screen)
/player                  → full-screen audio player (modal presentation)
/videos/[id]             → immersive video player (fullScreenModal)
/folders/[id]            → one folder's contents
/smart-lists/[id]        → one smart list
/playlists/[id]          → one playlist
/albums/[artist]/[album] → one album
/artists/[name]          → one artist
/settings/**             → settings stack (see Settings)
```

The tab bar is a custom JS tab bar (`src/components/floating-tabs.tsx`): a
floating pill with animated indicator; screens are plain JS tabs. Tab screens
can **remount on revisit**, so mount-time work must stay cheap — this matters
for the tab-freeze fix described under Browsing.

## Persistence layers

| Layer | Holds | Survives |
|---|---|---|
| SQLite `deep-player.db` | tracks, folders, folderTracks, playlists, playlistTracks, `playbackState` (position + lastPlayed), `vaultFolders`, hidden flags | app restarts; source of truth |
| MMKV | settings envelope, playback-position mirror, media-list UI blob (`deep-player-media-lists-v1`), theme/font/equalizer prefs | app restarts; synchronous reads before SQLite loads |
| Filesystem (`Paths.document`) | `thumbnails/<trackId>.jpg`, `cached-audio/`, `cached-video/` downloads | app restarts; artwork URIs in DB point here |
| In-memory only | file-existence cache (URI → bool, capped 2000, cleared after rescan), search-field WeakMap cache | current run only |

Two stores split responsibility cleanly:

- **`useDbStore`** (`src/lib/db/store.ts`) — all *media* state: `tracks`
  (everything not hidden), `publicTracks` (tracks minus vault-folder contents
  — what ordinary screens read), `hiddenTracks`, `folders`, `playlists`,
  `artists`/`albums` indexes, `recentlyPlayed`, `playbackPositions`,
  `lastPlayedAt`, vault helpers, and every mutation (`upsertTracks`,
  `toggleFavorite`, `setPlaybackPosition`, playlist CRUD, `deleteTrack(s)`,
  `setTrackHidden`, `recordPlayback`, …).
- **`useMediaListStore`** (`src/features/media-lists/`) — *presentation* state
  only: per-list layout/sort/filter and user smart-list rules. Persisted to
  MMKV with Zod validation (`parsePersistedMediaLists`); sections are
  `smart` / `music` / `video`, each with defaults plus per-list overrides.

## Library load flow (`useDbStore.load()`)

Triggered by `LibraryCacheWarmer` on mount, by screens that find
`isLoaded === false`, after every scan, and by `SettingsRuntime` when folder
settings change. Concurrent calls share one in-flight promise
(`loadInFlight`) — several tabs mounting at once never queue duplicate
full-library reads. The work itself runs inside `enqueueDbTask`:

1. `getDb()` opens the shared handle; on first run, seed default folders
   (`folder:all`, Favorites, Recently Added music + video)
   with `INSERT OR IGNORE`.
2. Read visible tracks (`hidden = 0`, newest first) and hidden tracks
   (`hidden = 1`) separately — hidden tracks stay in the DB and in playlists,
   they are just excluded from the browsing views.
3. Read `vaultFolders`; prune stale vault rows (folder path with no remaining
   tracks at/below it) in one transaction — **but never when the track table
   is empty**, because an empty snapshot can't distinguish "library deleted"
   from "failed scan", and pruning is destructive.
4. Build `publicTracks` = tracks minus anything under a vault folder.
5. `syncSeriesFolders(db, publicTracks)` regenerates smart series folders
   (season/episode grouping per folder settings) from the *public* snapshot
   only, so vault titles can never leak through a generated folder name.
6. In parallel: folders, folderTracks, playbackState rows, playlists,
   playlistTracks, and recently played (`playbackState.lastPlayedAt > 0`,
   newest first, limit 20, filtered to public ids).
7. Derive `artists` (distinct artist/albumArtist, sorted) and `albums`
   (distinct artist+album pairs, sorted) from the public snapshot.
8. **Merge playback positions:** SQLite rows vs. the MMKV mirror — the newer
   `lastPlayedAt` wins (progress writes are throttled, so MMKV can be ahead);
   write the merged map back to MMKV.
9. `set(...)` publishes everything with `isLoaded: true`.

Failure is fail-closed: `isLoaded` still becomes `true` with `error` set, but
`publicTracks`, `vaultFolders`, `artists`, `albums`, and `recentlyPlayed` are
emptied — a failed load can never expose vault contents, and screens show an
actionable retry state instead of spinning forever.

## Scanning flow (`src/lib/library/scan.ts`)

### Triggers

- **Automatic:** `SettingsRuntime` runs `scanMedia('all')` then `load()` when
  `folders.autoScan && folders.scanOnStartup` (errors caught and warned, never
  unhandled).
- **Manual:** settings music/video screens via `useLibraryScan` —
  `await scanMedia(kind)` then `await load()`, with success/failure alerts.
  Its `refresh()` only reloads from SQLite.
- **From the Music and Videos tabs:** `scanMedia('music')` and
  `scanMedia('video')` once on first mount when `folders.autoScan` is on.
  The scan throttle is stored per media kind, so the first scan of one kind
  does not suppress the first scan of the other.

All scans funnel through one module-level `scanQueue`, so only one scan ever
runs at a time across the app (concurrent scans used to destabilize the DB),
and the queue survives failures so a bad scan can't block later ones.
Progress is global: `useScanProgressStore` tracks `active`, `kind`, `phase`
(`searching → reading → tagging → thumbnails → saving → done`), `found`, and
`processed`, rendered by the root `ScanProgressModal`.

### One scan, per media type (`scanLibrary` / `scanVideos`)

```mermaid
flowchart TD
  A[loadExistingIndex: id, uri, size, duration, tags, artwork, favorite] --> B[Page: Query.exeForMetadata, 500 at a time]
  B --> C[Resolve URIs + sizes in batches of 64]
  C --> D{Unchanged file? same uri + duration + size}
  D -->|yes| E[Reuse stored tags/artwork/favorite]
  D -->|no| F[readMediaMetadataBatch: nexa tags, concurrency 6]
  F --> G[Video + no artwork? generate thumbnail]
  E --> H[Upsert page: multi-row INSERT in one transaction]
  G --> H
  H --> I{More pages?} -->|yes| B
  I -->|no| J[clearMediaFileCache + finish]
```

1. **Index what's already stored.** One queued query loads a lightweight row
   per existing track of this media type into a `Map` by asset id.
2. **Stream pages of 500.** `Query` filters by `MEDIA_TYPE` (audio/video),
   orders by creation time, and uses `exeForMetadata()` — the cheap metadata
   path (`id`, `filename`, `duration`, `creationTime`, `isFavorite`) that
   avoids resolving paths/decoding files. Dot-prefixed filenames are treated
   as hidden unless `folders.includeHidden`.
3. **Resolve URIs in batches of 64** (`Promise.all`): `Asset.getUri(ORIGINAL)`
   (original assets avoid iOS slow-mo/trimmed exports) plus a `File.info()`
   size stat. Assets that fail are skipped and counted; if *every* asset on a
   page fails, the scan throws `Unable to resolve media URIs`.
4. **Dedupe** (when `folders.detectDuplicates`): key `uri|size|durationMs`
   collapses repeated copies of the same file across pages, so duplicates
   become one library row.
5. **Skip unchanged files.** If the stored row has the same `uri` and
   `durationMs` (and same `size` when both sides have one — size 0 means a
   stat failed, so uri+duration still identify the file), the stored
   title/artist/album/genre/artwork/favorite are reused verbatim. This also
   fixed a persistence bug: rescans no longer overwrite in-app favorites with
   the MediaStore value.
6. **Tag only new/changed files** via `readMediaMetadataBatch`
   (`src/lib/metadata.ts`): nexa-metadata in `fast` mode with artwork on, raw/
   chapters/streams/derived payloads off (25 MB JS-read cap), 6 workers.
   Tags fill title/artist/album/albumArtist/genre, fall back-fill duration
   and mimeType, and set `artworkUri` when embedded art exists.
7. **Thumbnails for video gaps only** (`src/lib/library/thumbnails.ts`):
   tracks still lacking artwork get a frame grabbed at 1 s
   (`expo-video-thumbnails`, 4 workers, JPEG quality from the Appearance →
   Folders preference: low 0.4 / medium 0.7 / high 0.9) into
   `Paths.document/thumbnails/`. Embedded artwork always wins; unchanged
   videos already carry stored artwork from step 5. The thumbnail directory
   handle is created once, not stat-ed per video.
8. **Persist the page immediately.** `upsertTracks` writes multi-row
   `INSERT … VALUES (…),(…),…` statements (250 rows × 15 params per statement)
   inside one `withTransactionAsync`, all inside `enqueueDbTask`.
   `ON CONFLICT(id) DO UPDATE` keeps the larger size and
   `COALESCE`s artwork/localUri/favorite-preservation semantics, so a rescan
   never blanks out art or offline copies.
9. After both kinds (for `'all'`): `clearMediaFileCache()` invalidates the
   in-memory file-existence cache, and the progress store finishes/fails.

**Why this is fast now:** rescans of an unchanged library are mostly
MediaStore paging + URI resolution (no tag reads, no thumbnails); memory holds
one 500-asset page instead of three whole-library arrays; DB writes are ~1
native round trip per 250 rows instead of one awaited round trip per row; and
an interrupted scan keeps every completed page instead of losing 100% of its
work at the final save.

## Cache warming (offline copies + artwork)

`LibraryCacheWarmer` (root) calls `useLibraryCacheWarming(tracks)` once the
store loads — warming covers the *whole* library, not just the mounted tab.

- A `processedRef` set guarantees each track id is processed once per run, so
  store updates don't re-trigger download storms.
- `mapLimit(pending, 3, …)` bounds concurrency; a cancellation flag stops
  work on unmount.
- Per track: `cacheTrack` (`src/lib/library/cache.ts`) is a no-op for local
  URIs (returns `localUri`) and downloads `http(s)` URIs into
  `cached-audio/` or `cached-video/` under `Paths.document` when missing;
  `cacheArtwork` does the same for artwork when the
  `storage.thumbnailCache` setting is on. Results are persisted back via
  `setTrackLocalUri` / `setTrackArtworkUri`, so playback prefers the offline
  copy (`localUri ?? uri`).

## Browsing: tabs, lists, and the media-lists engine

Ordinary screens read `publicTracks` (plus `folders`, `playlists`,
`artists`, `albums` indexes) from `useDbStore`. Presentation — layout, sort,
filter — belongs to `src/features/media-lists/`:

- **Hooks** (`useMediaQuery`, `useMediaSort`, `useMediaFilter`,
  `useMediaLayout`, `useMediaListState`, `useAdaptiveColumns`, …) run
  sorting/filtering over the already-loaded rows in JS. Import via
  `@/features/media-lists/hooks`, never deep paths.
- **Services:** `media-query.service` (`sortMedia` — Schwartzian transform so
  keys are computed once per row; `matchesSearch` — lowercased fields cached
  in a `WeakMap` keyed by the immutable track snapshot), `media-action`,
  `smart-list` (system lists like Favorites/Recently Added/Long Videos +
  user rules), `thumbnail`, `media-file`, `video-subtitle`.
- **Adapters:** `buildMediaContext` *copies* the store snapshot before the
  engine touches it (the engine must never mutate live store state);
  `track-sort.adapter` + `useLegacySortBridge` keep older per-list sorting
  working — new code uses `useMediaSort` and leaves the bridge alone.
- **Layouts:** grid/list variants per section (`smart`/`music`/`video`) with
  per-list overrides; rows render through FlashList.

### The tab-change freeze (fixed) and missing-file badges

`useMissingMediaIds` (`media-file.service.ts` → `isMediaFileMissing`) checks
`File.exists` per track — a **synchronous native call**, cached by URI
(cap 2000, remote/platform schemes like `http:`, `ph:`, `assets-library:`
never reported missing). Tab screens remount on revisit, and this sweep used
to run for the whole library *during render* — a multi-second JS-thread
freeze on every tab switch, worst while a scan saturated native threads, which
in a release APK presents as the app dying. It now runs **after mount in
250-item slices** via `setTimeout(step, 0)` (deferred past the tab-switch
paint), publishing a new set only when the missing count actually changes.

### Screens on top of the engine

- **Folders tab** (`(tabs)/folders.tsx`): folder sections + `SmartListsSection`;
  tapping a folder pushes `/folders/[id]`.
- **Music tab** (`(tabs)/music.tsx`): one route, inner sections
  (songs/playlists/albums/artists/favorites) — no duplicate list screens.
  `?section=` deep-links land on a section.
- **Videos tab** (`(tabs)/videos.tsx`): scopes (All/Folders/…) over
  `VideoBrowser`; offers a rescan when empty.
- **Detail routes:** `/folders/[id]`, `/smart-lists/[id]`, `/playlists/[id]`,
  `/albums/[artist]/[album]`, `/artists/[name]` — all render the same list
  engine over a filtered slice of the snapshot.
- **Now playing everywhere:** `NowPlayingCard` sits on the tab screens and
  derives its colors from the current track's artwork (see Playback).

### Global search (`src/app/search.tsx`)

- Input is bound to the raw query (typing never lags); results use a
  **250 ms debounced** query via `useDebouncedValue` — searching the whole
  library per keystroke stuttered on large libraries.
- `searchLibrary` caps results per category (`SEARCH_RESULT_LIMIT`) across
  songs, videos, artists, albums, playlists, folders, and smart lists
  (system lists + custom). Category pills (All/Artists/Albums) narrow which
  groups render.
- Before typing: recent searches (a term ≥ 2 chars is saved after 1.5 s idle)
  plus browse rows with per-category counts (counted in one pass).
- Row actions: tap a song → `play(track)`; tap a video → `/videos/[id]`;
  long-press anything → track action sheet; other rows push their detail
  route. Hidden/vault media never appears here (it reads `publicTracks`).

## Playback

All playback state lives in `usePlayerStore` (`src/stores/player-store.ts`):
current `track`, `queue` + `queueIndex`, `isPlaying`, `isBuffering`,
`currentTime`/`duration`, `volume`/`isMuted`, `speed`, `repeatMode`,
`shuffleMode`, `playbackError`, and actions (`play`, `playAt`, `togglePlay`,
`next`, `previous`, `seekTo`/`seekBy`, `setVolume`, `toggleMute`, `setSpeed`/
`cycleSpeed`, `toggleRepeat`, `toggleShuffle`, queue reorder/remove).
`PlayerEngine` at the root binds this store to `expo-audio`, so audio keeps
playing while you navigate.

### Artwork-driven theming

`useArtworkPalette(uri)` (`src/hooks/use-artwork-palette.ts`) extracts colors
from the current track's artwork via `extractImageColors`
(`src/lib/image-colors.ts`), which **lazily** imports
`react-native-image-colors` (that module calls `requireNativeModule` at import
time and isn't in Expo Go — a static import would break the whole route
graph). The loader promise is cached, failures resolve to `null`, and callers
fall back to the app theme palette. The result feeds `ThemeOverrideProvider`,
so the player gradient/backdrop and the `NowPlayingCard` recolor per track.

### Audio player (`src/app/player.tsx`, modal)

- Artwork hero (80–88% of width, max 360 dp, hidden when the
  `player.showArtwork` setting is off), title/artist, favorite heart
  (`toggleFavorite` → SQLite).
- Transport: shuffle, previous, play/pause (gradient `PressableScale`), next,
  repeat (off/all/one). Speed segmented control (`PLAYBACK_SPEEDS`), volume
  slider + mute.
- **Queue:** "Up Next" card when collapsed; expanded queue supports tap-to-play,
  reorder (buttons + accessibility actions `moveUp`/`moveDown`/`remove`), and
  remove. The player owns its `TrackSheetHost` (`owner="player"`) because iOS
  modals sit above the root overlay layer.
- **Perf:** `PlayerScrubber` is a child component holding the
  `currentTime`/`duration` subscription, so playback ticks re-render only the
  progress bar, not the whole screen. Buffering label and a dismissible error
  card with "Try again" (`play(track)` again) cover failure states. Web gets
  keyboard shortcuts via `useMediaShortcuts`.

### Video player (`src/app/videos/[id].tsx`, fullScreenModal)

- Resolves the track from `publicTracks`; source is the offline copy first
  (`localUri ?? uri`). `useVideoPlayer` is configured with 0.25 s time
  updates, pitch preservation, double-tap seek increments from settings, and
  frame-rate strategy from settings.
- **Resume:** the stored position is captured once per route; on load the
  player seeks there only if it's > 10 s in and not within the end-guard of
  the duration. Positions save every 5 s during playback
  (`setPlaybackPosition` → SQLite + MMKV mirror), reset to 0 on `playToEnd`,
  and save once more on unmount if worth saving. `recordPlayback` feeds
  history/recently-played when enabled. Starting video pauses audio playback
  (and deactivates its lock-screen session).
- **Overlay controls:** tap toggles; auto-hide after the configured timeout
  (clamped 1–15 s, pinned while paused or while the options panel is open);
  a controls-lock mode leaves only an unlock button. Transport: play/pause,
  seek ∓`doubleTapSeek` seconds, mute, speed cycle
  (1 / 1.25 / 1.5 / 2 / 0.75 / 0.5), fullscreen. Options panel: aspect fit
  (Fit/Fill/Zoom, seeded from settings via `resolveContentFit`), brightness
  dim overlay, audio-track picker (when the file has > 1), subtitle toggle.
- **Platform behavior:** optional auto-fullscreen once per video, PiP gated
  on native support + setting + capability registry, orientation lock,
  status/nav-bar hiding (restored on exit), auto subtitle selection by
  preferred language (or file default), audio-focus mixing mode derived from
  playback/notification settings. `VideoScrubber` keeps the `timeUpdate`
  subscription local, same trick as the audio scrubber.

### Continue watching

Positions in SQLite `playbackState` are mirrored to MMKV
(`src/lib/storage/playback-cache.ts`) so the player can resume synchronously
before the load finishes; on load the newer timestamp wins (see Load flow).
`recentlyPlayed` (top 20 by last-played, public only) powers continue-watching
surfaces, backed by `ContinueWatchingFab` in the tabs layout.

### Track action sheet

`openTrackSheet(track)` (`src/stores/track-sheet-store.ts`) opens the shared
bottom sheet (play next, add to playlist, favorite, hide, delete, share,
details, …) hosted either at the root or inside the player modal. Sort
actions similarly route through `SortSheetHost`.

## Settings (`src/app/settings/**`)

Screens in `src/app/settings/` are organized by area — appearance (themes,
colors, interface, player), audio (output, equalizer, effects), playback
(general, background, interruptions), video (display, gestures, subtitles,
advanced), folders (scanning, organization, exclusions, smart-folders),
storage (cache, database, backup), privacy (app-lock, private-folders),
notifications, accessibility, advanced (engine, performance, diagnostics,
developer), legacy, hidden tracks, about/changelog/licenses, and a settings
search screen. Each area is its own route file under a settings `_layout`.

Rules that keep this subsystem sane (see `src/features/settings/AGENTS.md`):

- **Settings screens never call native modules.** `SettingsRuntime`
  (`src/features/settings/runtime/settings-runtime.tsx`) is the single native
  bridge: it syncs legacy folder sort settings into the sort store, reloads
  the library when folder settings change, and runs automatic scans.
- Settings persist through `settings.store` + `settings.persistence` (MMKV
  envelope, Zod-validated) — the same adapter the media-lists store reuses.
- Capability-gated features check `isCapabilitySupported(...)`
  (`capabilities/capability.registry`) before touching native APIs, so
  unsupported platforms degrade instead of crashing (same philosophy as the
  lazy image-colors import).

### App lock & the private vault

- `AppLockGate` (root layout) blocks the entire `Stack` until unlocked when
  app-lock is enabled (`settings/privacy/app-lock.tsx`).
- **Vault folders** (`vaultFolders` table, managed via `addVaultFolder` /
  `removeVaultFolder` / `loadVaultFolders`): any track whose URI is at/below a
  vault folder key is excluded from `publicTracks`, search, artists/albums
  indexes, series-folder generation, and recently-played. Vault screens read
  `getVaultTracks(folderKey?)` / `getEligibleFolders()` (`src/lib/vault/`)
  behind `isVaultUnlocked()` / `requireVaultUnlocked()`.
- Because vault titles must never leak, folder generation and indexes are
  derived from the public snapshot only, and a failed load empties both
  snapshots (fail-closed).
- `clearPlaybackHistory()` wipes positions/history for privacy clear-on-exit.

### Permissions

`PermissionRequests` runs `requestMissingPermissions()` once on open. The
scan pipeline assumes media-library permission is granted; files that vanish
or lose SAF permission stay as rows and surface as "missing" via
`useMissingMediaIds` rather than crashing playback paths.

## Performance notes (why lists/search/player feel different now)

- **Scrubbers are leaf components** — 4×/s time ticks re-render only the
  progress bar (`PlayerScrubber`, `VideoScrubber`).
- **Images:** `recyclingKey` + `cachePolicy="memory-disk"` on `MediaArtwork`
  and `VideoCard` (SDK 58's default is disk-only, and FlashList recycles
  cells) so artwork doesn't flicker/re-decode while scrolling.
- **Accessibility motion:** one module-level `AccessibilityInfo` listener
  shared via `useSyncExternalStore` (`features/settings/hooks/use-motion.ts`)
  instead of a listener per row (`PressableScale`, `MediaArtwork`).
- **Query engine:** Schwartzian-transform sort + `WeakMap` search-field cache
  (safe because track snapshots are immutable — updates spread new objects).
- **Missing-file sweep:** chunked/async after mount (see Browsing) instead of
  a synchronous per-track native stat during render.
- **Scan:** incremental, streaming, batched (see Scanning).
- React Compiler is on, so manual `memo` was deprioritized in favor of
  subscription isolation and native-call reduction.

## Build & verification

```bash
npm ci                        # npm repo (no bun.lock) — use npx, never bunx
npx expo install <pkg>        # resolves SDK-compatible versions
npx expo start                # dev server
npm run android               # local dev build (Expo Go cannot run this app)
npm run ios
npm run lint && npm run typecheck   # the two CI gates
npx maestro test .maestro/smoke-tabs.yaml
npx maestro test .maestro/smoke-folders.yaml
```

`android/` and `ios/` are generated (CNG), gitignored, and regenerated by CI
with `npx expo prebuild --platform android --clean` — never hand-edit them;
configure native behavior in `app.json`/config plugins. There is **no unit
test runner**; lint, typecheck, and Maestro flows (device/emulator required)
are the gates.

## Troubleshooting the "app exits on tab change" report (APK)

Root causes addressed in code: (1) the synchronous missing-file sweep on tab
remount — now deferred/chunked; (2) whole-library scan arrays + a single
end-of-scan save — now page-streamed with per-page persistence, so an
interrupted scan keeps its progress; (3) concurrent scan/load writes — now
serialized via `scanQueue` + `enqueueDbTask`. If an exit persists on-device,
capture `adb logcat *:E` right after a tab switch — a native crash names the
failing module directly.

## File map (where things live)

| Path | Owns |
|---|---|
| `src/app/_layout.tsx` | Root providers, hydration gates, overlays, Stack |
| `src/app/(tabs)/*` | Folders / Music / Videos / User tabs |
| `src/app/player.tsx`, `src/app/videos/[id].tsx` | Audio + video players |
| `src/app/search.tsx` | Global search |
| `src/lib/db/` (`schema`, `store`, `queue`) | SQLite schema, media store, write serialization |
| `src/lib/library/` (`scan`, `thumbnails`, `cache`, `series`, `file-name`) | Scan pipeline, thumbnails, offline cache, smart series folders |
| `src/lib/metadata.ts` | nexa-metadata tag extraction (fast mode) |
| `src/lib/storage/` (`mmkv`, `playback-cache`) | MMKV accessors + resume-position mirror |
| `src/lib/vault/` | Vault path math + lock gating |
| `src/features/media-lists/` | List presentation: store, hooks, services, adapters, components |
| `src/features/settings/` | Settings store/schema, `SettingsRuntime` native bridge, app-lock |
| `src/stores/` | Player, scan-progress, sort, layout, font-size, track-sheet, search-history |
| `src/components/` | UI kit (`ui/`), tabs, sheets, cache-warmer, permission requests |


