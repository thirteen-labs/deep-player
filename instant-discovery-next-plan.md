# Instant File Discovery Engine: Next Plan

Date: 2026-12-27
Status: active
Related: [audit and pass 1 report](docs/reviews/2026-12-27-instant-discovery-audit.md), [discovery task list](discovery-task-list.md), [scan optimization findings](scan-optimization.md)

## Mission

Make finding, displaying and searching music and videos as close to instantaneous as possible. The app must never wait for a complete device scan before showing available media. Files already in storage are pointed to, never imported or copied.

## Acceptance criteria carried from the finalization

1. Instant loading: read the existing SQLite index immediately, show cached files before discovery, never block navigation, render progressively, and show empty state only after the initial database query confirms no indexed files.
2. Fast discovery: Android MediaStore as the primary source, essential metadata only, no unnecessary per file native calls, no URI resolution for every file before publish, bounded concurrency, small batches, newly discovered files first.
3. Database: SQLite as the file index with indexes on asset ID, media type, filename, modification date, artist and album; investigate FTS5; batch transactions; incremental updates; never reload the full library for small changes.
4. Search: local index only, never starts a device scan, debounced, covers filename, title, artist and album, independent of background scanning.
5. Background: non blocking incremental scans, immediate publish, separate delete reconciliation, no duplicate simultaneous scans, preserved cancellation and recovery.
6. File access: play original files from accessible URIs, resolve URIs lazily, handle inaccessible and deleted files gracefully, never copy or import original media.
7. Performance protection: no expensive tag extraction or thumbnail generation during initial discovery, no repeated file size stats, no unnecessary thousands of records in React state, FlashList for large collections, serialized SQLite operations.
8. Testing: 100, 1,000, 5,000 and 10,000 plus files, empty storage, mixed formats, deleted and inaccessible files, limited permissions, cold and warm startup, measured on a physical Android device.

## Pass 1, landed

Audit recorded first in `docs/reviews/2026-12-27-instant-discovery-audit.md`. Gates `npm run lint` and `npm run typecheck` pass.

| Change | Files |
|---|---|
| Zero native call fast path for unchanged assets using provider modification time and duration | `src/lib/media-engine/discovery.ts`, `src/lib/media-engine/scan-manager.ts` |
| Smaller first page (100, then 500) and descending creation or modification order | `src/lib/media-engine/discovery.ts`, `src/lib/media-engine/scan-manager.ts` |
| Deferred tags, thumbnails and missing size stats in bounded keyset batches of 100, with resume via `metadataStatus = 0` | `src/lib/media-engine/enrichment.ts`, `src/lib/media-engine/indexer.ts`, `src/lib/media-engine/scan-manager.ts` |
| Incremental removal patch and derived view sync replace the end of scan full load | `src/lib/db/store.ts`, `src/lib/media-engine/publish.ts`, `src/lib/media-engine/scan-manager.ts` |
| Provider filename stored, indexed and searchable; title indexed; `patchTracks` set lookup | `src/lib/db/schema.ts`, `src/features/media-lists/services/media-query.service.ts`, `src/lib/db/store.ts` |
| Deferred and bounded startup cache warming | `src/hooks/use-library-cache-warming.ts` |
| Perf marks for first cached paint and first visible files, surfaced in the debug overlay | `src/components/library-cache-warmer.tsx`, `src/features/settings/runtime/debug-overlay.tsx` |

Explicitly deferred to the steps below: separate delete reconciliation pass, FTS5, paged SQLite list reads and visible range missing file checks.

## Step 1: Physical Android baseline and regression measurement

Next action. Do not start Step 3 or Step 4 until these numbers exist.

- Run `npm run android` on a physical device and enable `advanced.debugOverlay`.
- Capture `startup:firstCachedPaint`, `library:load`, `scan:*:firstVisible`, `scan:*:enrichment`, `scan:*:discovery`, `scan:*:duration`, `scan:*:pages:N`, `scan:*:unchanged:*` and `db:queue` from the overlay or `exportPerfRecords()` in `src/lib/perf/index.ts`. Persisted ring lives in MMKV under `deep-player-perf`.
- Run the full matrix: 100, 1,000, 5,000 and 10,000 plus files, empty storage, mixed audio and video formats, deleted and inaccessible files, limited permissions, cold startup and warm startup. Include a no change rescan and an added or removed file rescan.
- Export each run as JSON and save under `docs/reviews/` with the device model and Android version.
- Exit: first visible results arrive before discovery completes on a 10,000 file library, warm no change rescan shows `scan:*:unchanged` near total asset count with no `getUri` storm, and no scan corrupts playback, playlists, favorites, folders, history or vault.

## Step 2: Separate delete reconciliation

Small follow up, independent of Step 1 numbers.

- Wire `sweepDeletes` (`src/lib/media-engine/scan-manager.ts:313`) or a dedicated ID only reconcile into the background and change observer paths, so deletions can be reconciled without a full discovery pass.
- Use `collectAllAssetIds` (`src/lib/media-engine/discovery.ts:90`) and `decidePrune` (`src/lib/media-engine/reconcile.ts:9`), then `pruneMissingTracks` plus `publishRemoved` and `publishDerived`.
- Keep the guarded full scan prune as the correctness backstop. Never prune on cancelled, empty or failed runs, and never prune hidden or skipped IDs.
- Avoid overlapping with `scanQueue`; run through the same single flight manager.
- Exit: deleting files while the app is backgrounded reconciles on the next delta or background pass without a full discovery run, and no live track is removed by mistake.

## Step 3: Bound React state and SQLite list reads

Conditional on Step 1 showing memory or render pressure on large libraries. This is a load bearing design choice, so run `/architect` if the data model or paging contract is not settled before coding.

- Introduce DB backed paged queries for the common list case: media type, hidden filter, vault filter, sort, search and limit/offset, using the existing indexes.
- Keep `services/media-query.service.ts` for complex filters that are not pushed into SQL.
- Replace whole list publication with visible range updates to `useDbStore`, keeping FlashList and memoized row props intact.
- Move missing file checks to the visible range (`src/features/media-lists/services/media-file.service.ts`) instead of sweeping whole lists.
- Preserve fail closed public snapshots and vault privacy at every query boundary.
- Exit: bounded memory on 10,000 plus and 50,000 plus files, smooth FlashList scrolling, and unchanged playback, playlists, favorites, folders, history and theming.

## Step 4: SQLite FTS5 search

Conditional on Step 1 and Step 3 profiling showing JS substring search as a bottleneck.

- Verify FTS5 availability in the bundled SQLite of Expo SDK 58 on Android before writing SQL.
- Design vault safe indexing first. Either index only public rows, or apply the vault folder filter after `MATCH` and never expose raw `tracks` rows from search. A naive FTS table over all tracks would bypass vault privacy and is rejected.
- Keep the 250 ms debounce (`useMediaQuery.ts`, `app/search.tsx`), the 20 result per group cap (`utils/search.ts`), and zero device scan triggers from search.
- Provide a LIKE fallback when FTS5 is unavailable.
- Exit: search stays independent of background scanning, remains debounced, covers filename, title, artist and album, and never leaks vault content.

## Step 5: Native MediaStore module

Conditional and only if Step 1 and Step 3 show a hard ceiling in the managed `expo-media-library` path.

- Swapping the provider stays localized to `src/lib/media-engine/discovery.ts` (`queryMetadataPage`, `collectAllAssetIds`, `resolveTracks`), so `scan-manager.ts` and the store are untouched.
- Measure improvement against the managed baseline before adopting, with no regression in permission handling or limited access behavior.
- Exit: measured improvement on device and no regression.

## Guardrails for every step

- Keep all multi table writes serialized through `enqueueDbTask`.
- Preserve playback, playlists, favorites, folders, vault, hidden rows, history and theming.
- Keep the public snapshot fail closed and generated series folders built from public tracks only.
- Never copy or import original media; playback resolves `track.localUri ?? track.uri`.
- Verify Expo SDK 58 APIs against `https://docs.expo.dev/versions/v58.0.0/` before touching native APIs.
- Every new column needs an ALTER guard in `getDb()`; never rebuild or drop `deep-player.db`.
- Gates for every PR: `npm run lint`, `npm run typecheck`, plus Maestro smoke flows when a device or emulator is available.
- npm and npx only, never bunx.
