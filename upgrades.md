# Upgrades tracker

Tracking for the performance upgrades from the codebase review.
Status values: `done`, `in progress`, `pending`.

The gates for every entry are `npm run lint && npm run typecheck`.
Device checks are listed per entry when they are still open.

## Phase 1 (implemented)

### U1 — Scan trigger conflict and failed-scan throttle
- **Status:** done (code + device)
- **Impact:** high
- **Files:** `src/lib/library/scan.ts`, `src/app/(tabs)/music.tsx`
- **What changed:**
  - A scan now records the last-scan time only for the kinds it covered (music, video, or both). A music scan no longer throttles the first video scan.
  - A failed scan gives its throttle slot back, so Retry runs at once instead of waiting 30 s.
  - Music retry now passes `force: true`, the same as the Videos tab.
- **Device check (2026-12-15):** clean install, permissions allowed. Music tab started the music scan at once. Videos tab started the video scan right after the music scan ended (same throttle window). Both scans finished.

### U2 — Resolved theme identity and subscription count
- **Status:** done (code)
- **Impact:** high (every themed component)
- **Files:** `src/hooks/use-theme-store.ts`
- **What changed:**
  - One shallow-compared subscription per store replaces up to nine field subscriptions in `useResolvedTheme`.
  - The resolved palette is cached by its inputs (theme name, accent, high contrast), so `useTheme()` returns the same object until the theme changes. Memoized rows keep their render.

### U3 — List row stability (FlashList)
- **Status:** done (code)
- **Impact:** medium-high
- **Files:** `src/components/videos/video-browser.tsx`, `src/components/music/track-browser.tsx`, `src/components/ui/track-row.tsx`
- **What changed:**
  - `VideoTile` and `VideoRow` are wrapped in `memo`.
  - The base `TrackRow` is wrapped in `memo`.
  - `VideoBrowser` builds `extraData` once with `useMemo` instead of a new object on each render.
  - `missingIds` is part of `extraData` in both browsers, so the "File unavailable" notice updates correctly.

### U4 — SQLite write tuning
- **Status:** done (code)
- **Impact:** medium
- **Files:** `src/lib/db/schema.ts`
- **What changed:**
  - Added `PRAGMA synchronous = NORMAL` with WAL. Fewer fsyncs per write; a crash can lose the last transaction but not corrupt the file.
  - The one-time duration repair runs in one transaction with the `user_version` bump, so an interrupted repair cannot leave half-fixed rows.

### U5 — Dev-only perf logging
- **Status:** done (code)
- **Impact:** low-medium (release builds)
- **Files:** `src/lib/perf/index.ts`
- **What changed:** `[perf]` lines are logged only when `__DEV__` is true. The in-memory ring still fills in every build for the debug overlay.

## Phase 2

### U6 — First-run scan order
- **Status:** done (code)
- **Impact:** high on first run
- **Files:** `src/lib/library/scan.ts`
- **What changed:** after each finished page is saved, the scan calls `useDbStore.getState().load()`. Open lists now fill while the scan still runs, not only after it ends. The store reads go through `enqueueDbTask`, so they wait for the page write and never overlap it. Scans still run one at a time.

### U7 — Playback ticks and list re-queries
- **Status:** done (code)
- **Impact:** high during playback
- **Files:** `src/components/ui/now-playing-card.tsx`, `src/features/media-lists/hooks/useLibraryMediaContext.ts`, `src/components/music/track-browser.tsx`, `src/components/videos/video-browser.tsx`
- **What changed:**
  - `NowPlayingProgress` is a small child component that owns the `currentTime`/`duration` subscriptions. The 4-per-second ticks re-render the progress bar only, not the whole card.
  - `useLibraryQueryContext` returns a query context that depends only on `folderTracks` and reads playback state live through getters. Track and video lists use it for `useMediaQuery` (and the video `folders` scope), so saving progress every few seconds no longer re-runs list queries.
- **Not changed:** smart-list cards and the video row progress still use the reactive `useLibraryMediaContext` because they show playback state.

### U8 — Search cost
- **Status:** done (code)
- **Impact:** medium on large libraries
- **Files:** `src/utils/search.ts`
- **What changed:** album, playlist, folder and smart-list names are normalized and cached in a `WeakMap` by entity identity. Artist strings use a bounded string cache. Each keystroke no longer trims and lower-cases the same names again.

### U9 — Missing-file sweep
- **Status:** done (code)
- **Impact:** medium on large libraries
- **Files:** `src/features/media-lists/services/media-file.service.ts`, `src/lib/library/scan.ts`
- **What changed:** after a scan clears the existence cache, it marks every file it just got from the media store as present (`markMediaFilesPresent`). The missing-file sweep then skips one native existence check per item for those files. The cache is still cleared on the next scan, so a deleted file is still reported. The sweep still runs in slices.

### U10 — Unvirtualized lists
- **Status:** done (code + device)
- **Impact:** medium
- **Files:** `src/app/player.tsx`, `src/app/search.tsx`, `src/components/ui/collection-list.tsx`, `src/components/folders/folder-section.tsx`, `src/components/videos/video-list.tsx`, `src/features/media-lists/components/smart-lists-section.tsx`, `src/components/settings/video-library-list.tsx`, `src/app/folders/[id].tsx`, `src/components/ui/info-row.tsx`, `src/components/ui/volume-slider.tsx`, `src/components/ui/scrubber.tsx`
- **What changed:**
  - Player screen: the queue rows are now cells of one root `FlashList`; the player controls are its header. The queue no longer renders every row inside a `ScrollView`. The bordered queue card is gone; the header row and rows sit on the screen background.
  - Search results: one flat `FlashList` of section headers and rows replaces the mapped result groups. Browse and recent searches (small) use a `ScrollView`.
  - Collection lists and video lists take an `embedded` prop for use inside an outer `ScrollView` (Folders sections, folder detail, settings video lists). Embedded mode renders plain rows, so no virtualized list sits inside a `ScrollView`. Smart lists in the Folders hub render plain rows too. Standalone lists keep `FlashList`.
- **Device check (2026-12-15):**
  - Search: opening `deepplayer://search?q=lo` showed the browse view, then the results list after debounce ("Songs 20 results", "Videos 1 result"). Scrolling down and up worked. Tapping a song row started playback. Tapping a video row opened the video player.
  - Folder video list: Folders tab -> "Folders" segment -> "Bro" (3 videos) rendered the embedded video list (thumbnails, titles, durations). Tapping the first video opened the video player.
  - Player queue: opened the player with a 1418-track queue. Queue rows rendered after opening the queue. Scrolling worked. Tapping a queue row played that track (row became active). Move down worked (row order changed). Remove worked (queue count changed and the row left the list). No header overlap was seen.
  - Layout fix: long video titles in search rows overlapped the right-side "Play" value. Fixed by adding `flexShrink: 1` to the label text in `src/components/ui/info-row.tsx`. Re-checked on device: the title now truncates.
  - Runtime fix: tapping "Up Next" exposed a crash in `VolumeSlider` (`setVolume` called from a UI worklet). Fixed by using `Gesture.Tap().runOnJS(true)` in `src/components/ui/volume-slider.tsx` and `src/components/ui/scrubber.tsx`. After relaunch, the player and queue checks ran without that crash.

### U11 — Scan progress animation
- **Status:** done (code)
- **Impact:** low
- **Files:** `src/components/ui/scan-progress-modal.tsx`
- **What changed:** the fill bar animates `scaleX` from a left transform origin instead of `width`, so it no longer triggers layout on each frame.
