# Deep Player: logic and UI improvement review

Reviewed: 2026-12-12  
Scope: repository context, route structure, library scanning and persistence, browsing/search, playback state, settings capabilities, and shared UI patterns. This is a code review memo, not a device usability study; recommendations below are based on source inspection and should be confirmed against real libraries and devices.

## Product and architecture context

Deep Player is a local-first Expo SDK 58 / React Native media player. Expo Router owns screens, SQLite is the durable library store, MMKV mirrors selected hot state, Zustand holds app/player state, and `enqueueDbTask` serializes library loads and writes. Music, video, and smart lists share media-list hooks and components. Settings are registry-driven, and native side effects are centralized in `SettingsRuntime`.

The code has useful foundations already: scan requests serialize, DB maintenance has a queue, duplicate full-library loads are coalesced, vault tracks are filtered from public snapshots, per-list sorting/filtering is shared, long lists use FlashList, and player progress writes are throttled. The next improvements should build on those contracts.

## Recommended order

### P0 — Make scanning complete and understandable

`src/lib/library/scan.ts` sets `SCAN_LIMIT = 500` and issues one query with `.limit(SCAN_LIMIT)`; there is no page cursor or continuation loop. As written, a library larger than 500 assets of a media type can remain partially indexed, while the scan path returns without an explicit “partial” state. The sort is creation-time ascending, so a capped scan can favor older assets.

- Page through media-library results until exhausted, using the SDK 58 API documented for the installed Expo package. Keep URI resolution and metadata extraction bounded in batches.
- Surface scan progress, scanned/imported/skipped counts, last successful scan time, and retryable failure state in the library/settings UI.
- Preserve the serialized DB queue and global scan queue; verify that refreshes during playback and tab changes do not create overlapping scans or reload storms.
- Decide and document how removed device assets are reconciled. The current scan upserts discovered assets but the inspected path does not remove DB rows absent from a later scan; avoid deleting rows when a scan failed or only covered one page.

Acceptance signal: a library larger than 500 items is fully indexed; interrupted scans are resumable/retryable; the UI distinguishes complete, partial, and failed scans.

### P1 — Scale search and database-derived views

`src/utils/search.ts` applies independent array filters for every category, and `src/app/search.tsx` recomputes on each query change. Tracks, artists, albums, folders, and playlists are already loaded into memory, so each keystroke performs work across the full snapshot. This is simple and reasonable for small libraries, but cost grows linearly with library size and repeated typing.

- Add a short debounce and keep the input immediately responsive. Preserve the latest query when navigating into universal search from a list.
- For large libraries, move media matching to indexed SQLite queries and retrieve only a bounded, ranked result set per category. Keep smart-list semantics explicit rather than quietly changing match behavior.
- Normalize searchable fields once (or in a derived index) instead of lowercasing each candidate for every keystroke; define locale and diacritic behavior.
- Rank exact title/name matches and prefix matches ahead of broad substring matches; make “show more” available where the hard 20-item cap currently hides matching results.

Acceptance signal: search remains responsive on a large library, result order feels predictable, and users can reach matches beyond the first 20.

### P1 — Close playback interruption and resume edge cases

The player persists progress every five seconds and on explicit transitions, which avoids per-tick SQLite writes. Interruption handling currently infers some interruption states from audio status text and app foreground/background transitions. Runtime capabilities explicitly report dedicated interruption handling as unsupported in `src/features/settings/capabilities/runtime-capabilities.ts`, and the roadmap lists this as planned work.

- Treat interruption behavior as a state machine: capture whether playback was active before interruption, pause reliably, and resume only if it was previously playing and the user has not since paused/switched tracks.
- Handle app backgrounding, audio focus loss/gain, headset disconnect/reconnect, and repeated or overlapping interruptions consistently across Android and iOS; expose only behavior supported by the installed engine.
- Persist a final position on pause/track switch/app state transition, and guard asynchronous writes so an older track's delayed write cannot overwrite a newer state.
- Add manual/device verification for interruption sequences before advertising the setting as functional.

Acceptance signal: incoming call or another audio app pauses playback; completion resumes only prior playback; a manual pause or track change during interruption is respected.

### P2 — Make library state and navigation clearer

The Music screen puts Songs, Playlists, Albums, Artists, and Favorites behind an inner section selector. The Folders route currently shows smart lists and generated video-series folders. This may be intentional, but the distinction between the four primary tabs and nested browsing areas is not obvious from the route names alone.

- Check the first-run path with an empty library: make “grant access / scan / choose files” a direct, visible next action, and distinguish permission denial from a genuinely empty library.
- Show scan state and library totals where users expect to manage their collection, not only as a generic loading or empty message.
- Keep current section/search/filter/sort state when the user opens a detail route and returns; check route parameter behavior when quickly switching inner sections.
- Review whether “Folders” should include physical folders or be labeled to explain that it contains smart lists and video series. Keep labels aligned with actual contents.
- Make destructive and collection actions provide immediate feedback and a recoverable path where practical; verify selected-item operations with large selections.

Acceptance signal: a new user can get from launch to a playable item without guessing where to scan or browse, and back navigation restores their browsing context.

### P2 — Finish the accessibility and readability pass

Accessibility support is present on many player and video controls, but coverage is uneven across browsing controls and rows. For example, `src/components/ui/track-row.tsx` provides a play/select label, while the video browser exposes richer selection and long-press actions. The project scope already tracks a broader accessibility pass.

- Audit every icon-only button, selection state, sort/filter control, playback slider, tab, and modal for a useful label, role, value, and state.
- Ensure selection and active playback are conveyed beyond color alone; test VoiceOver and TalkBack order and announcements.
- Check dynamic text scaling on narrow devices and long titles, especially toolbars, tiles, player controls, and settings rows. Avoid clipping primary actions.
- Review contrast in custom themes and artwork-derived palettes, including focus/pressed/disabled states.

Acceptance signal: core scan, browse, search, select, play, and settings tasks are completable with screen readers and large text.

### P3 — Remove misleading unfinished entry points

There are reachable settings routes that deliberately render “Coming soon” (`become-supporter`, `send-feedback`, and `stream-url`). The scope already records placeholder route cleanup and identifies several deferred product decisions.

- For each route, either implement a small useful flow, remove or disable the entry point, or state clearly why it is unavailable and what the user can do instead.
- Keep route discovery and category metadata in sync so search and settings do not send users to generic dead ends.

Acceptance signal: no normal navigation path ends at an unexplained placeholder.

## Cross-cutting implementation notes

- Preserve the SQLite/MMKV roles and route all multi-table scan/load operations through `enqueueDbTask`.
- Keep native calls behind the settings runtime and validate any Expo API change against the versioned SDK 58 docs before implementation.
- Prefer shared helpers/components when more than one screen has the same stable behavior; keep intentionally different music/video interactions local.
- The repo has lint and typecheck scripts, but no unit-test runner. For behavior changes, add or extend Maestro coverage where device/emulator setup allows, then run the repo's lint/typecheck gates. This review did not run checks or device flows.

## Suggested next slice

Start with scan pagination and honest scan status. It affects whether the rest of the product can find the user's media, has a clear source-level limitation, and provides a concrete foundation for measuring search and list performance on realistic libraries. Then address interruption behavior and complete the accessibility pass already listed in the project scope.
