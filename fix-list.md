# Deep Player fix list

Source: the performance audit of 2026-12-14. Status: checked on a device on 2026-12-14 (Infinix X6532, Android 14, development build). See the Status tables for what ran on the device and what was only read in code.

## How to read this list

- Work from the top. Do not start a lower group before the group above it is done.
- Each item has an ID, the fix, the files, why it matters, and the test that proves it is fixed.
- Size: **S** = under half a day, **M** = one day, **L** = more than one day.
- A fix counts as done only when its test passes on a device with your real library (thousands of files).

## Counts

| Priority | Items | Meaning |
| --- | --- | --- |
| Critical | 5 | Blocks responsiveness, or makes every other fix unprovable |
| High | 8 | Clear performance or data-loss risk, hits normal use |
| Medium | 7 | Real cost, but not on the main path |
| Low | 4 | Clean-up and hygiene |
| Decision | 2 | Needs your call, or missing tools |
| Total | 26 | |

---

## Status (2026-12-14)

Device: Infinix X6532 (Android 14, SDK 34), development build, 1649 tracks (1418 music, 231 video). Cold startup to UI ready: 2.0–2.5 s. Library load JS heap after load: 25–55 MB. `npm run typecheck` and `npm run lint` pass.

Two device bugs were found and fixed in this round:

- `accessibilityState` received numbers (SQLite 0/1 and `&&` expressions), which crashed the Music and Videos tabs with `JSApplicationIllegalArgumentException`. Fixed by normalizing `favorite`/`hidden` to booleans in `store.ts` and forcing boolean ternary results in `track-browser.tsx`, `video-browser.tsx` and `SettingSwitch.tsx`. After the fix both tabs open with 0 illegal-argument errors.
- The "Cancel scan" button in the scan modal did not stop a scan when tapped (Back did). The button was moved outside the `accessible` progressbar group. The tap path is still not proven on the device.
- Duration units were wrong by a factor of 1,000. MediaStore and `exeForMetadata()` return milliseconds, but the old scan multiplied by 1,000 a second time, so a 3-minute song was stored near 6,238,440,000 and a short video showed 1:12:43. Nexa metadata returns seconds and is converted once in `metadata.ts`. Scan now passes milliseconds through (`msDuration`), the store repairs legacy values over 180,000,000, and a one-time gated repair (`user_version = 3`) fixes rows still above that line. Re-scan rewrote the rest. Device totals after the forced music rescan: 231 videos sum to 118,781,945 ms (longest 4,432,992 ms = 1:13:53), 1,418 music tracks sum to 378,217,000 ms (average 266,726 ms, longest 6,238,440 ms); no row is over 180,000,000. Displays use `h:mm:ss` for video/music and `d:hh:mm:ss` at one day or more for folders. I did not get a clean on-screen shot of the badges because a "Library updated" dialog blocked the tabs and taps did not dismiss it, so the stored values above are the proof, not a screenshot.

| Item | Status | Change |
| --- | --- | --- |
| C1 scan modal | partly proven on device | The modal is dismissible and a Back press stopped a music scan in 0.95 s (logs show the scan ended early). Automatic scans are throttled by a persisted `lastScanAt` claimed up front; concurrent matching requests coalesce. `backgroundScan` defaults off. The "Cancel scan" tap did **not** stop scans in device tests (it ran to completion); Back did. |
| C2 measurement | proven on device | `src/lib/perf/` logged startup, tab-switch, db-queue, scan and search durations and heap samples on the device. Cold `startup:toUiReady` 1372–2496 ms; `tab:switch` 594–1156 ms first-visit (over the 100 ms target); warm `tab:switch` 199–250 ms after all tabs visited, 212–234 ms in a steady run; `db:queue` sample 292 ms idle, up to ~13.8 s during load/scan; heap 15–25 MB at start, 25–55 MB after load. Duration unit check on the device (2026-12-14 evening): scan ingress is milliseconds end to end (`exeForMetadata()` on Android/iOS, `msDuration` in `scan.ts`, `secondsToMs` only for Nexa seconds in `metadata.ts`); stored totals after repair and forced rescan are video 118,781,945 ms / music 378,217,000 ms with no value over 180,000,000. |
| C3 errors | done (code) | Root `AppErrorBoundary` + crash handlers; player and video position/history/preload writes go through `runTracked`. |
| C4 memory bounds | partly done | Position cache capped at 400 (MMKV and the zustand mirrors), cache-warmer set capped at 500, generated-image dirs capped at 400, pre-shuffle queue copy dropped on queue changes, memory samples after load/scan, one redundant full-table URI scan removed from `load()`. Paging the library `load()` itself is **not** done. |
| C5 indexes | proven on device | `hidden, addedAt`, `mediaType`, `lastPlayedAt`, and folder/playlist join-key indexes are in `SCHEMA_SQL` and in the device database (5 indexes present). Query plans use them; sample queries took ~0.1–0.2 ms. |
| M1 images | partly done | `width`/`height` stored from media metadata so `resolutionLabel` returns a value; sized `Image` sources + `onError` fallbacks; generated-image eviction. Native thumbnail files cannot be requested at display size: SDK 58 `expo-video-thumbnails` has no size option, and `expo-video`'s sized variant returns in-memory refs from a loaded player, not persistable files. |
| M2 search | proven on device | One pass fills songs+videos (capped), one normalized field set per track, query kept in `search-query-store` across navigation. On the device a `glory` search returned 3 songs; the timed search pass measured 9.8 ms and 326 ms. The 326 ms sample is over the 150 ms target. |
| M3 duplicate state | partly done | `universalSort` is the single sort authority (bridge is one-way, lists never write back on mount); shuffle-off restores the pre-shuffle order following the currently playing track. Playback position is still mirrored SQLite (authoritative) + MMKV hot copy + capped zustand mirror. |
| M4 startup gate | proven on device | Gate is `settingsHydrated && fontsReady`; permissions and the audio engine mount only after it; splash flourish is 180 ms. Device cold `startup:toUiReady` measured 1372–2496 ms. There is no earlier baseline in this round to compare against. |
| M5 lifecycle | done (code) | One AppState coordinator with ordered phases (privacy, player, appLock, scan); player session persisted to MMKV, snapshotted synchronously on background, restored paused after a kill (duration sleep timers are dropped rather than restored unfired). |
| M6 dead settings | done (code) | `pauseOnHeadphoneDisconnect`, `resumeOnHeadphoneConnect`, `stopWhenTaskRemoved` removed from types/defaults/Zod/search/capabilities; stored settings are sanitized onto defaults so old blobs still load. |
| M7 cache bridge | done (code) | Storage cache screen asks `SettingsRuntime` via `requestClearVideoCache()`; no native video-cache calls outside the runtime. |
| D1 device measurement | done | `adb` and a device were attached. Timings, the database state and the prune behaviour were checked on the device. Flat memory over 30 minutes, FPS, HEVC/AV1, lock screen/headset and release-build checks were not run. |
| D2 crash provider | open | Console-only `reportError`/`runTracked` for now; picking a provider is still your call. |

| Item | Status | Change |
| --- | --- | --- |
| H1 one database connection | done | `getDb()` is the only open path. The root `SQLiteProvider` is gone, the settings table is created by `SCHEMA_SQL`, preferences and the equalizer use `getDb()`, and a failed open no longer poisons later retries. |
| H2 queue every write | done | Every mutation in `src/lib/db/store.ts` runs inside `enqueueDbTask`; `deleteTracks` and `deletePlaylist` use one transaction each. |
| H3 prune deleted files | done (proven on device) | A finished, uncancelled scan deletes only rows whose id was not returned, not skipped, not filtered as a dot-file and not user-hidden. Playlist, folder and resume links go with the row. Device run on 2026-12-14: a deleted file lost its row (`Pruned 1 media row(s)`), the row count went 1651 → 1650, and a user-hidden row whose file was gone stayed. Cancel and empty-store guards are read from the code, not run on the device. |
| H4 cancel a scan | partly proven on device | Cancellation runs through the scan loop and the progress store. On the device, Back stopped a music scan in 0.95 s. The "Cancel scan" button tap did not stop scans in the tests; the button was moved outside the progressbar group, but the tap path is still not proven. |
| H5 one-pass artwork | done | `library-lists.tsx` builds album and artist cover maps once instead of filtering every track per row. |
| H6 one scroll owner | partly done | `TrackList` is a FlashList and its screens do not scroll, and the Music sections fill the screen. The player queue and the search results still map their rows. |
| H7 stable rows | done | Video renderers and `extraData` are stable; `VideoRow` and `TrackTile` are memoized. |
| H8 video failure path | done | A rejected `replaceAsync` now shows an error card with a "Try again" action. |
| L1 permissions | done | `WRITE_EXTERNAL_STORAGE` is blocked (the merged manifest marks it `tools:node="remove"`), and `POST_NOTIFICATIONS` is declared. A per-SDK scope needs a config plugin, so it is not applied. |
| L2 unused channel | done | The unused `playback` notification channel is gone. |
| L3 dead code | done | The per-row `upsertTracks` is removed from the store. |
| L4 silent catches | done | Permission, file-picker and settings failures log a warning. |

## Critical

| ID | Fix | Files | Why | Done when |
| --- | --- | --- | --- | --- |
| C1 | Make the scan modal dismissible. Add a cancel flag. Throttle the foreground scan (compare a stored `lastScanAt` and skip when nothing changed). Default `backgroundScan` off. | `src/components/ui/scan-progress-modal.tsx:92`, `src/features/settings/runtime/settings-runtime.tsx:236-257`, `src/features/settings/defaults/settings.defaults.ts`, `src/lib/library/scan.ts` | The modal blocks the whole app. Foreground returns queue a full library scan with no throttle. This is the largest responsiveness problem and breaks the rule that navigation never waits for a scan. | Back and close stop the scan. Ten background/foreground cycles start at most one scan. Tab switching stays responsive during a scan. **Size M** |
| C2 | Add a small measurement module: startup marks, tab switch timing, database queue timing, scan duration, one memory sample. | new `src/lib/perf/`, `src/app/_layout.tsx`, `src/lib/db/queue.ts`, `src/lib/library/scan.ts` | No timing exists anywhere. Without it no other item can be proven, and the checklist shows 0 verified checks. | Logs show startup, tab, database and scan numbers on a device. **Size M** |
| C3 | Add one error boundary at the root and a crash handler. Catch the fire-and-forget writes (`void setPlaybackPosition(...)` and others). | `src/app/_layout.tsx:117-129`, `src/stores/player-store.ts:126`, `src/lib/db/store.ts` | One render error blanks the app. Unhandled rejections lose playback positions without a trace. | A thrown error in a screen shows a fallback, not a white screen. A failed position write logs a warning. **Size S** |
| C4 | Bound the data held in memory: page the library `load()`, or load tracks per screen. Cap the playback position cache with an eviction rule. Cap the cache warmer set. Drop the queue copy when the queue changes. Add a memory sample. | `src/lib/db/store.ts:215-258`, `src/lib/storage/playback-cache.ts:73-77`, `src/hooks/use-library-cache-warming.ts:15-22`, `src/stores/player-store.ts:683-695` | The full library is held three times as `tracks`, `publicTracks` and `hiddenTracks`, plus artist and album indexes rebuilt on each change. Caches grow for the whole session with no limit. | Memory after 30 minutes of use stays flat. A 5 000 file library opens without a long stall. **Size L** |
| C5 | Add indexes to the schema: `hidden, addedAt`, `lastPlayedAt`, `mediaType`, plus the foreign keys used by folder and playlist joins. | `src/lib/db/schema.ts:78-139`, `src/db/settings-table.ts:22-27` | There are zero `CREATE INDEX`. Hot queries such as `WHERE hidden = 0 ORDER BY addedAt DESC` read the whole table. Artist and album filtering moved to JavaScript because no index helps. | Query plan shows index use. Library open and sort measure faster than the C2 baseline. **Size S** |

---

## High

| ID | Fix | Files | Why | Done when |
| --- | --- | --- | --- | --- |
| H1 | Open the database once. Do not cache a rejected `dbPromise`; clear it so a retry can work. | `src/app/_layout.tsx:95-100`, `src/lib/db/schema.ts:146-164`, `src/db/theme-preference.ts:7` | `SQLiteProvider` and `getDb()` open `deep-player.db` separately. One failed open poisons every later call. | Only one open path. A forced open failure recovers on the next attempt. **Size S** |
| H2 | Send every multi-table write through `enqueueDbTask`. Wrap `deleteTracks` in one transaction. | `src/lib/db/store.ts:322-612`, `src/lib/db/queue.ts:8-16` | Favorites, positions, playback records, playlist edits and deletes bypass the queue. A kill mid-delete leaves orphan folder and playlist rows. This breaks `src/lib/db/AGENTS.md`. | No direct `execute` outside the queue for multi-table work. A killed delete leaves no orphans. **Size M** |
| H3 | Prune rows for files that no longer exist. Diff stored ids against the scan result and delete the missing ones, with their folder and playlist links. | `src/lib/library/scan.ts:177-194,354`, `src/features/media-lists/services/media-file.service.ts:25-44` | The scan only upserts. Deleted files stay in SQLite and in every list for ever, and the UI only flags them as unavailable. | Delete a file on the device, scan, and it is gone from the library. **Size M** |
| H4 | Make a scan cancellable end to end. Pass a cancel signal into the page loop and stop between pages. | `src/lib/library/scan.ts`, `src/components/ui/scan-progress-modal.tsx` | There is no `AbortController` and no cancel flag. A scan cannot be stopped. Page commits mean no work is lost, so stopping is safe. | Cancel stops within one page and the library keeps the pages already written. **Size S** |
| H5 | Replace the per-row filters with one pass. Build artist and album maps once per list render. | `src/components/music/library-lists.tsx:79-83,119-121` | `albums.map` filters the full track array each time, and so does each artist and playlist row. This is quadratic in library size. `src/utils/folder-tracks.ts:12-31` already shows the one-pass pattern. | One map build per render, no `filter` inside a row or group loop. **Size S** |
| H6 | Remove nested scrolling. Give each screen one scroll owner. Virtualize the queue, search results and track rows. | `src/components/ui/screen.tsx:45,89-104`, `src/app/(tabs)/folders.tsx:101`, `src/app/(tabs)/music.tsx:82`, `src/components/ui/track-list.tsx:48-63`, `src/app/player.tsx:405-476`, `src/app/search.tsx:267-366` | A FlashList inside a `ScrollView` loses virtualization and windowing. Long track and queue lists map every row at once. | No FlashList inside a scroll view. A 1 000 row list mounts a small window of rows. **Size L** |
| H7 | Memoize rows. Stable callbacks (`useCallback`), stable `extraData`, and format values computed once. | `src/components/music/track-browser.tsx:255-293`, `src/components/videos/video-list.tsx:48-53`, `src/components/ui/track-list.tsx` | No `memo` is used anywhere in `src`. Fresh inline callbacks and `extraData` objects re-render every row on each parent render. | Row render count stays flat when an unrelated value changes. **Size M** |
| H8 | Add a catch and a recovery action to the video load path. Map a rejected `replaceAsync` to the error state and offer retry or skip. | `src/app/videos/[id].tsx:281,569-580` | A damaged or unsupported file rejects with no catch and depends on a status event. The error state is passive. Audio already has a guarded path. | A broken file shows the error state with a retry. **Size S** |

---

## Medium

| ID | Fix | Files | Why | Done when |
| --- | --- | --- | --- | --- |
| M1 | Request sized thumbnails and sized image sources. Add an `onError` fallback. Add a cache limit or an eviction rule. Populate video resolution. | `src/lib/library/thumbnails.ts:29-44`, `src/lib/library/cache.ts:48-53`, `src/components/videos/*` | Images decode at native size. One file per item is kept for ever. A broken URI renders blank. `resolutionLabel` always returns null. | Thumbnails are requested at display size. A bad URI shows a placeholder. The resolution label shows a real value. **Size M** |
| M2 | Speed up search. Keep one normalized search field per track, filter once for both groups, and keep the query across navigation. | `src/utils/search.ts:51-72`, `src/features/media-lists/hooks/useMediaQuery.ts:28-31` | The scan filters the full array twice. The query resets when you leave the screen. The 250 ms debounce and the `WeakMap` help but the scan stays linear. | One filter pass per query. The query survives a back and forward. Typing stays under 150 ms on a large library. **Size M** |
| M3 | Remove the duplicate state. Drop `useSortStore.universalSort` or make it the only source. Fix shuffle off so it restores the original order. Keep playback position in one place. | `src/features/media-lists/hooks/useLegacySortBridge.ts`, `src/stores/player-store.ts:846-849`, `src/lib/storage/playback-cache.ts`, `src/lib/db/store.ts` | Two sort sources, three position stores, and settings mirrored into three stores. Shuffle off does not restore the queue. Each copy is a bug source. | One sort source. Shuffle off restores the pre-shuffle order. One position store. **Size L** |
| M4 | Shorten the startup gate. Do not block the UI on all four flags plus a fixed 600 ms splash. Defer the permission prompt and the audio engine. | `src/app/_layout.tsx:108,130-133` | The UI waits on `hydrated`, `fontScaleHydrated`, `settingsHydrated`, `fontsReady` and a 600 ms animation. Library data still loads after that. | First frame shows with cached data only. Startup time measured and lower than the C2 baseline. **Size M** |
| M5 | Coordinate the lifecycle. Replace the four AppState listeners with one, or give them an explicit order. Persist the player session (track, queue, volume, speed, repeat, shuffle, sleep timer). | `src/stores/player-store.ts:927-930`, `src/features/settings/runtime/settings-runtime.tsx:245-272`, `src/features/settings/runtime/app-lock.tsx:89-100` | Lock, resume and scan order is implicit. After process death the player session is gone. | One listener or a documented order. The player state returns after a kill and relaunch. **Size M** |
| M6 | Implement or remove the dead settings. `pauseOnHeadphoneDisconnect`, `resumeOnHeadphoneConnect`, `stopWhenTaskRemoved`. | `src/features/settings/*`, `src/stores/player-store.ts` | Three settings are defined and validated but never used. The user sees controls that do nothing. | Each setting either changes behaviour or is gone from the UI. **Size S** |
| M7 | Route the storage cache screen through `SettingsRuntime`. | `src/app/settings/storage/cache.tsx:1,22-23`, `src/features/settings/runtime/settings-runtime.tsx:294-300` | The screen calls native video cache APIs directly. This breaks the single-bridge rule. The correct path already exists. | No native call outside `SettingsRuntime`. **Size S** |

---

## Low

| ID | Fix | Files | Why | Done when |
| --- | --- | --- | --- | --- |
| L1 | Scope `READ_EXTERNAL_STORAGE` and `WRITE_EXTERNAL_STORAGE` with `maxSdkVersion`. Drop `WRITE_` if nothing writes shared storage. Add `POST_NOTIFICATIONS` to the explicit list. | `app.json:23-33`, `src/lib/permissions.ts:133-141` | The legacy permissions are no-ops on Android 13+ and are often flagged in review. The notification permission is requested but not declared in the list. | A prebuild manifest shows the same permission set as the code requests. **Size S** |
| L2 | Remove or use the `playback` notification channel. | `src/lib/notifications.ts:32-37` | The channel is created and never used. | No unused channel. **Size S** |
| L3 | Delete the unused per-row `upsertTracks`. | `src/lib/db/store.ts:322-362` | It awaits one write per row and nothing calls it. | Dead code removed. **Size S** |
| L4 | Add a message to the silent catches. | `src/stores/player-store.ts:270`, `src/lib/permissions.ts:54-162` | Failures leave no trace, which makes diagnosis hard. | Each catch logs the reason. **Size S** |

---

## Decision and blocked

| ID | Item | Why it is open | What is needed |
| --- | --- | --- | --- |
| D1 | Measurement needs a device. | `adb` is not on the machine and no device is attached, so logcat and profiling are impossible. | Install platform-tools and attach a device. C2, and every "done when" test, depends on this. |
| D2 | Crash reporting and analytics. | The audit found no crash SDK. Adding one is a product and privacy decision. | Pick a provider and approve the account, or state that you want no third party. |

---

## Do not touch yet

These parts are already correct on inspection. Changing them adds risk without a measured gain.

- Audio engine: one root-mounted player at `src/app/_layout.tsx:108`. No second instance anywhere.
- Thumbnail generation: scan time only, concurrency 4.
- FlashList 2.3.2: needs New Architecture, and SDK 58 is New-Architecture-only. No config change is needed.
- `expo-media-library` 58.0.15: the app uses the `Query`/`Asset` API. The deprecated methods warning does not apply.
- Artwork palette: lazy import, cached by URI, `quality: 'low'`.

---

## Suggested order

1. **Milestone 1, unblock and measure:** C1, C2, C3, D1. You get a usable app and a baseline.
2. **Milestone 2, data layer:** C5, H1, H2, H3. Faster queries, one connection, safe writes, no stale rows.
3. **Milestone 3, memory:** C4, plus the cache caps. Then re-measure against the baseline.
4. **Milestone 4, lists and rendering:** H5, H6, H7, H8.
5. **Milestone 5, the rest:** H4, M1 to M7, L1 to L4.

Re-run the C2 measurements after each milestone. Change one group at a time so the numbers mean something.

---

## Open verification

These checklist items cannot be ticked yet: warm tab switch under 100 ms (measured 199–250 ms warm, 594–1156 ms first visit; split timing shows ~28–42 ms commit-to-frame and ~180 ms press-to-commit in the JS tab navigator; freezing blurred tabs and `detachInactiveScreens={false}` both measured worse and were reverted), screen render under 300 ms, search under 150 ms (measured 9.8 ms and 326 ms), cached library load under 300 ms, 60 FPS baseline, duplicate scan count, duplicate player count, crash count, flat memory over a 30 minute session, warm startup, first-scan JS stalls, lock screen and headset commands, Android 13 notification behaviour, HEVC/AV1/VP9 playback, low memory behaviour, and release versus development comparison.
