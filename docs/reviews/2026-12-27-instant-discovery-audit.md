# Audit: instant file discovery engine

Date: 2026-12-27
Scope: current implementation of media discovery, indexing, search, and presentation against the Instant File Discovery Engine specification.
Status: audit before code changes. No application code was modified for this audit.

## Summary

The app is already an index of pointers rather than a media importer. SQLite stores provider asset IDs and URIs that point at files in place. On-device original media is never copied into app storage. Startup reads the SQLite index immediately, discovery runs asynchronously, and list screens use FlashList.

The main gaps are in the discovery loop itself. It resolves a URI and stats the file for every asset in each page before publishing anything, and it runs tag extraction and thumbnail generation inline on new files before the first page reaches the UI. A full store reload also runs at the end of any scan that changed data. Together these delay the first visible results and make warm rescans do much more native work than necessary.

## Compliance by requirement

### 1. Instant loading: partial

Met:
- `LibraryCacheWarmer` (`src/components/library-cache-warmer.tsx:16`) calls `useDbStore.load()` at startup as soon as it mounts. Tabs also call `load()` when `isLoaded` is false (`src/app/(tabs)/music.tsx:82`, `src/app/(tabs)/videos.tsx:44`).
- `useDbStore.load()` (`src/lib/db/store.ts:230`) deduplicates concurrent callers with `loadInFlight` and runs inside `enqueueDbTask`, so discovery never blocks navigation.
- Empty states are driven by `isLoading={!isLoaded}` (`music.tsx:157, 175`) and the browser empty state, so they appear only after the initial database read.

Gap:
- The first discovery page cannot publish until URI resolution, file stat, and enrichment for that page have all finished. On a cold scan of a large library this delays progressive results.

### 2. Fast discovery: partial

Met:
- Android MediaStore is the primary source through the SDK 58 `Query` builder (`src/lib/media-engine/discovery.ts:103`).
- `exeForMetadata()` reads lightweight provider fields only (no per asset `getInfo()`).
- Page size is 500 with one page lookahead prefetch (`src/lib/media-engine/scan-manager.ts:131-149`).
- URI resolution uses a bounded 24 worker pool (`discovery.ts:19, 157-171`).
- Delta scans query `MODIFICATION_TIME >= cutoff` with a 10 minute overlap (`scan-manager.ts:74-84`).

Gaps:
- `resolveTracks()` calls `getUri()` for every asset in every page, including unchanged rows, before publishing results (`discovery.ts:140-155`, `scan-manager.ts:164-176`). Unchanged rows can be detected from provider `modificationTime` and `duration` with zero native calls.
- `getFileSize()` calls `new File(uri).size` for every new or changed asset (`discovery.ts:34-42, 148`), even when size is not required.
- Full scans order by `CREATION_TIME` ascending (`discovery.ts:115-117`, default ascending per SDK 58 docs), so the newest files appear last instead of first.
- Page size 500 is coarse for first paint. A smaller first batch would show results sooner.

### 3. Database optimization: partial

Met:
- SQLite `deep-player.db` is the file index (`src/lib/db/schema.ts:3`), with WAL and synchronous NORMAL.
- Asset ID is the primary key. Indexes exist for media type, artist, album, modification date, hidden plus addedAt, folder path, and link tables (`schema.ts:154-160, 205-206`).
- Upserts are 250 row multi row statements inside one transaction (`src/lib/media-engine/indexer.ts:67-84`).
- Intermediate scan publishing uses `publishPatch` and `patchTracks` (`src/lib/media-engine/publish.ts:12`, `src/lib/db/store.ts:371`), not a full reload.
- All multi table operations serialize through `enqueueDbTask` (`src/lib/db/queue.ts:10`).

Gaps:
- There is no `filename` column or index. Android MediaStore content URIs end in a numeric ID, so deriving a filename from `item.uri` (`src/features/media-lists/services/media-query.service.ts:26-29`) cannot match the real filename. Provider `AssetMetadata.filename` is available for free in discovery.
- There is no index on `title`.
- At the end of any scan with changes or prunes, `publishFull()` calls `useDbStore.load()` (`scan-manager.ts:294-297`), reloading the entire library for small changes. Pruned IDs have no incremental store patch.
- FTS5 is not present. Investigation note: adding an FTS5 virtual table would speed up substring searches on very large libraries, but the current search engine operates over the already loaded public snapshot with a WeakMap cache of normalized fields (`media-query.service.ts:51-74`). Because the public snapshot is filtered by vault folder keys, a naive FTS5 query over the raw tracks table could bypass vault privacy. A correct FTS5 path must either index only public rows or apply the vault filter after the query. That is a larger change than needed for this pass, so it is deferred rather than introduced without a privacy safe design.

### 4. Search optimization: mostly met

Met:
- Search uses the local snapshot only (`src/features/media-lists/hooks/useMediaQuery.ts`, `media-query.service.ts:4-5`), never starts a device scan, and is independent of background scanning.
- Typing is debounced by 250 ms.
- Search fields include title, artist, album, album artist, genre, mime type, URI filename, and folder name (`media-query.service.ts:58-74`), with normalized fields cached per item identity.

Gap:
- Filename search relies on parsing `item.uri`, which fails for Android content URIs. Storing `AssetMetadata.filename` and including it in `searchFields` fixes this.

### 5. Background processing: mostly met

Met:
- Discovery runs asynchronously through `scanMedia` (`src/lib/media-engine/scan-manager.ts:384`).
- `scanQueue` plus in flight coalescing prevents duplicate simultaneous scans (`:379-427`).
- A 30 second per kind throttle in MMKV limits redundant automatic scans (`:21, 30-46`).
- Cancellation is supported via `useScanProgressStore.cancelRequested`, with MMKV checkpoints that persist `seenIds` and `skippedIds` and resume within 10 minutes (`checkpoint.ts:7-20`, `scan-manager.ts:89-110, 238-272`).
- Deletion reconciliation is guarded: full mode only, no cancellation, non empty result, never hidden or skipped IDs (`reconcile.ts:9-22`, `scan-manager.ts:279-288`).

Gap:
- Deletion reconciliation runs at the end of a full discovery pass instead of as a separate pass. `sweepDeletes` (`scan-manager.ts:313`) exists for an ID only sweep but has no caller. Keeping the guarded full pass as the correctness backstop while also exposing an independent sweep is the smallest step toward separation.

### 6. File access: met

- Playback resolves `track.localUri ?? track.uri` (`src/stores/player-store.ts:168`) and plays the original file from its provider URI.
- `resolveTracks()` requests `AssetUriVersion.ORIGINAL` (`discovery.ts:145`).
- `cacheTrack()` only downloads http(s) URIs and returns null for local URIs (`src/lib/library/cache.ts:54-57`), so on device media is never copied.
- Unresolvable URIs are skipped and recorded in `skippedIds` (`discovery.ts:150-154`), and the missing file service checks existence with a cache (`src/features/media-lists/services/media-file.service.ts`).

### 7. Performance protection: partial

Met:
- FlashList is used for track lists, video lists, collection lists, and search (`src/components/ui/track-list.tsx`, `src/components/videos/video-browser.tsx`, `src/components/music/track-browser.tsx`, `src/app/search.tsx`).
- SQLite operations are serialized by `enqueueDbTask`.
- Perf instrumentation exists in `src/lib/perf/index.ts` and records scan duration, page count, discovery, enrichment, indexing, presentation, and DB queue time.

Gaps:
- `enrichChanged()` runs inline in the discovery loop (`scan-manager.ts:204-210`), so initial discovery reads tags and generates video thumbnails before publishing the batch. On first scan every row is changed, so this is expensive on the critical path.
- `getFileSize()` runs per new asset during discovery (`discovery.ts:148`).
- All tracks, public tracks, hidden tracks, and artist/album indexes live in React state (`src/lib/db/store.ts:209-226`). Moving list queries into paged SQLite reads would reduce state size at 10,000 plus files, but it is a broad rewrite of working screens and is deliberately not part of this pass.

### 8. Testing: not yet run

No device measurements were taken during this audit. `src/lib/perf/index.ts` provides marks and measures for on device timing. A physical Android test matrix of 100, 1,000, 5,000, and 10,000 plus files, empty storage, deleted and inaccessible files, limited permissions, and cold and warm startup is owed after the targeted changes land.

## Ranked minimal fix plan

1. Zero native call fast path for unchanged assets using provider modification time and duration, reusing the stored row directly.
2. Defer tag extraction and video thumbnail generation until after essential rows are published, in bounded batches with cancellation and a follow up patch.
3. Defer or eliminate repeated file size stats during initial discovery.
4. Smaller first page (for example 100, then 500) and descending creation or modification order so newly discovered files appear first.
5. Store provider `filename`, add `filename` and `title` indexes, and include `filename` in search fields.
6. Incremental store patch for pruned IDs and removal of the end of scan `publishFull()` so small changes never reload the entire library.
7. Add perf marks for first page, unchanged fast path, deferred enrichment, and first visible patch, then run the device test matrix.

## Invariants to preserve

- Playback, playlists, favorites, folders, vault privacy, hidden rows, history, and theming stay untouched.
- Upsert conflict rules keep user owned state (`indexer.ts:10-30`).
- Prune guardrails stay intact: full mode only, no cancellation, non empty snapshot, never hidden or skipped rows.
- `enqueueDbTask` serialization stays intact for every multi table task.
- Checkpoint and cancel and resume behavior stay intact.
- Original media is never copied or imported.

## Changes landed after the audit

All changes are confined to the discovery, indexing and presentation plumbing. Screens, playback, playlists, favorites, folders, vault, history and theming are unchanged.

- `src/lib/media-engine/discovery.ts`: first page of 100 then pages of 500, descending creation or modification order so new files come first, `isProviderUnchanged` and `existingToTrack` for zero native call reuse of indexed rows, `resolveTracks` no longer stats files, provider filename captured on each track, `readFileSize` exported for deferred use.
- `src/lib/media-engine/scan-manager.ts`: unchanged rows bypass URI resolution entirely; only new or changed candidates enter the 24 worker URI pool; enrichment is deferred until after essential rows are upserted and published; checkpoint is written before enrichment so cancellation resumes cleanly; pruned IDs are patched into the store incrementally; end of scan `publishFull` is replaced by `publishDerived`.
- `src/lib/media-engine/enrichment.ts`: `enrichPendingRows` loads pending rows in keyset batches of 100, computes missing sizes once with bounded concurrency, runs tag and thumbnail extraction, then upserts and publishes a patch per batch. `metadataStatus = 0` rows left by an interrupted run resume automatically on the next scan.
- `src/lib/media-engine/indexer.ts`: `filename` column in upserts and stored index reads, keyset loader for pending enrichment rows, conflict rule resets `metadataStatus` to 0 only when a provider file actually changed so modified files get fresh tags while deferred enrichment writes do not loop.
- `src/lib/db/schema.ts`: `filename` column with an upgrade guard, plus indexes on `filename` and `title`. Asset ID is already the primary key and indexes already exist for media type, modification date, artist and album.
- `src/lib/db/store.ts`: `patchRemovedTracks` and `refreshDerivedViews` replace the full reload after scans, and `patchTracks` now uses a set lookup instead of repeated linear scans.
- `src/lib/media-engine/publish.ts`: `publishRemoved` and `publishDerived` helpers.
- `src/features/media-lists/services/media-query.service.ts`: provider `filename` included in search fields, fixing filename search on Android content URIs.
- `src/hooks/use-library-cache-warming.ts`: deferred by 1.5 s and capped at 50 rows per effect so startup cache work does not compete with first paint.
- `src/components/library-cache-warmer.tsx` and `src/features/settings/runtime/debug-overlay.tsx`: perf marks for first cached paint and first visible scan results, shown in the debug overlay for device benchmarking.

## On device measurement

Run `npm run android` on a physical device with `advanced.debugOverlay` enabled. The overlay now shows cached paint, `library:load`, `scan:*:firstVisible`, `scan:*:enrichment` and `scan:*:duration`. The full ring is available through `exportPerfRecords()` from `src/lib/perf/index.ts` and persists in MMKV under `deep-player-perf`.

Test matrix still owed on hardware: 100, 1,000, 5,000 and 10,000 plus files, empty storage, mixed formats, deleted and inaccessible files, limited permissions, and cold and warm startup.

Deliberately deferred: FTS5 and paged SQLite list reads. Current search is local, debounced and independent of scanning, and a correct FTS5 or paged list path must preserve vault filtering before replacing the in-memory public snapshot. That is a broader rewrite of working screens and should follow on device baseline numbers.

