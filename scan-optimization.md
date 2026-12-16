# Scan / File Fetch Optimization Plan

## Summary
File discovery/scanning is functional but its cost scales poorly because each scanned page triggers a full library rebuild. The best near-term win is to decouple durable per-page persistence from full-store publishing, then reduce redundant loads and avoidable native work. Larger gains come from delta discovery and (if needed) DB-backed/paged library reads.

This plan is based on the current implementation in:
- `src/lib/library/scan.ts` (device scan/fetch, dedupe, metadata, thumbnails, persist, prune)
- `src/lib/db/store.ts` (library load/snapshot rebuild)
- `src/lib/db/schema.ts` / `src/lib/db/queue.ts` (SQLite schema/indexes, serialized DB queue)
- `src/lib/metadata.ts` (tag/artwork extraction)
- `src/lib/library/thumbnails.ts` (video thumbnail generation/cache)
- `src/features/settings/runtime/settings-runtime.tsx` and `src/hooks/use-library-scan.ts` (scan triggers)
- `src/app/(tabs)/music.tsx`, `src/app/(tabs)/videos.tsx` (tab load/scan behavior)
- `src/features/media-lists/hooks/useMediaQuery.ts`, `src/features/media-lists/services/media-query.service.ts`, `src/features/media-lists/hooks/useLibraryMediaContext.ts` (in-memory list query path)

## Current Flow

### 1) Triggers
- Startup/background auto-scan: `SettingsRuntime` calls `scanMedia('all')` when `folders.autoScan` + startup/background setting allows, then `useDbStore.getState().load()`.
- Manual rescan: `useLibraryScan()` calls `scanMedia(kind, { force: true })`, then `load()`.
- Music/Videos tabs: call `load()` on mount if needed; module-scope guards trigger one auto scan per app session (`scanMedia('music'|'video')`) then `load()`.

### 2) Device scan (`scanMedia`)
- Serializes scans globally (`scanQueue`) and coalesces matching in-flight scans.
- Throttles automatic scans per media kind for 30s (`SCAN_THROTTLE_MS`, MMKV key `deep-player-scans:lastScanAt:<kind>`). `force` bypasses throttle.
- Discovers media with `expo-media-library` paged query (`SCAN_PAGE_SIZE = 500`, ordered by creation time).
- Resolves each asset URI/size (`Asset.getUri({ version: ORIGINAL })`, `File(uri).info()`) in batches (`URI_BATCH_SIZE = 64`).
- Dedupes optional (`uri|size|roundedDuration`). Reuses existing DB row when unchanged (`uri + duration`, and size when known) to skip metadata/thumbnail work.
- Reads metadata only for changed/new items (`readMediaMetadataBatch`, concurrency 6). Generates thumbnails only for changed videos missing artwork (concurrency 4, cached files).
- Upserts page rows in chunks (`UPSERT_CHUNK_ROWS = 250`) inside a DB transaction via `enqueueDbTask`.
- **After each saved page:** calls `useDbStore.getState().load()` to publish progress.
- On completion: prunes missing rows (unless cancelled/empty/skipped cases), clears/seeds missing-file cache, marks scan finished, writes `lastScanAt`.

### 3) DB load (`useDbStore.load`)
- Deduped by shared in-flight promise, but performs a full rebuild inside `enqueueDbTask`.
- Reads visible + hidden tracks, vault folders, prunes stale vault keys (safe-guarded), builds public snapshot, syncs generated series folders, reads folders/folderTracks/playback/playlists/playlistTracks/recently played, derives artist/album indexes, merges DB + MMKV playback cache (newer timestamp wins), sets Zustand state.
- Failure mode is fail-closed for public/vault-derived views (`publicTracks` emptied) while marking load complete with error.

### 4) List display/query
- Screens pass `publicTracks` into list browsers.
- `useMediaQuery` debounces search (250ms) and runs in-memory `queryMedia()` (search/filter/sort/slice) over already-loaded rows.
- `useLibraryQueryContext()` keeps playback positions/lastPlayedAt as live getters to avoid rerunning queries on playback-position updates.
- Lists use FlashList; missing-file checks are cached and swept in chunks.

## Findings / Bottlenecks (priority order)

### B1. Full library rebuild per scanned page (primary)
- **Evidence:** `scan.ts` persists each page, then does `await useDbStore.getState().load()` in the same page loop. `store.ts` `load()` rebuilds most library state (tracks, vault, series sync, relations, indexes, playback merge).
- **Impact:** Scan time becomes roughly `pages x full-rebuild cost` plus queue contention. Also delays the next scan page because load is awaited.
- **Confidence:** High (directly visible in code).

### B2. Redundant post-scan loads
- **Evidence:** `use-library-scan.ts` and `settings-runtime.tsx` call `load()` after `scanMedia()`. Tabs also scan then load.
- **Impact:** Extra full rebuilds/DB queue work, especially on manual rescan and startup/background flows.
- **Confidence:** High.

### B3. Full discovery/resolution on every scan (no delta)
- **Evidence:** scan pages through full media-store result set and resolves URI+size for every asset before unchanged reuse can skip metadata extraction.
- **Impact:** Native call volume scales with total library size, even when few files changed.
- **Confidence:** High.

### B4. Per-asset filesystem stat cost
- **Evidence:** `resolveTracks()` always calls `getFileSize()` (`File(uri).info()`), in addition to `getUri()`.
- **Impact:** Extra native I/O per asset on hot path; only sometimes needed (dedupe / unchanged confirmation).
- **Confidence:** High.

### B5. Full in-memory load/query model
- **Evidence:** `load()` reads full track rows and derives indexes; UI query path filters/sorts full arrays in memory (`queryMedia`).
- **Impact:** Linear CPU/memory growth and full recompute on refresh. Usually acceptable for medium libraries, but limits headroom.
- **Confidence:** Medium (depends on real library size/device).

### B6. Expensive side effects during frequent loads
- **Evidence:** `load()` prunes stale vault keys and runs `syncSeriesFolders()` on every load.
- **Impact:** Extra work during scan-progress publishes and routine refreshes.
- **Confidence:** Medium-High (cost depends on data volume; behavior is clearly on every load).

## Optimization Plan

### Phase 0 — Baseline & instrumentation (do first)
**Goal:** confirm real bottleneck on-device before/after changes.

Changes:
- Add `perfMark`/`perfMeasure` around `useDbStore.load()` phases in `src/lib/db/store.ts`:
  - read visible/hidden tracks
  - vault load/prune
  - series sync
  - read folders/relations/playback rows
  - derive indexes/snapshot
  - playback cache merge/write
- Add scan counters in `src/lib/library/scan.ts` (log/perf events): pages scanned, assets seen, resolved, skipped, unchanged reused, changed/tagged, thumbnails generated, pruned, total duration.
- Record a simple before/after test matrix (small/large library; cold start scan; manual rescan; no-change rescan).

Validation:
- `npm run lint`
- `npm run typecheck`
- Manual device run: observe scan time, time-to-first-results, UI responsiveness during scan.

### Phase 1 — Remove full-reload multiplier (highest ROI)
**Goal:** keep durability and progressive UI without rebuilding the whole store every page.

Changes (preferred):
1. **Change scan publish strategy in `src/lib/library/scan.ts`:**
   - Keep per-page upsert transaction (durability/progress preserved).
   - Replace per-page `load()` with throttled publish:
     - publish on first completed page (fast first paint),
     - then publish every `N` pages or every 1000-2000ms,
     - always publish once at end; publish on cancel only if partial results should remain visible (they are already persisted).
   - Add a small in-scan "dirty/pending publish" flag.
2. **Single post-scan load owner:**
   - Make `scanMedia()` responsible for final publish/load, or return metadata (`{ changed: boolean; published: boolean }` / similar).
   - Remove redundant `load()` calls in `src/hooks/use-library-scan.ts` and `src/features/settings/runtime/settings-runtime.tsx` when scan already published.
   - Keep tab-mount `load()` for initial DB hydration (separate concern).
3. **Guard expensive load side effects during frequent publishes (optional but useful):**
   - Add a `load()` option/internal path for "light refresh" during active scan (skip or defer `syncSeriesFolders` / vault stale-prune when safe), then do a full reconcile at scan end.
   - Only do this with explicit invariants preserved (see Risks).

Expected effect:
- Large reduction in scan wall time and DB queue contention.
- Faster time-to-first-results without repeated full rebuilds.

### Phase 2 — Reduce native scan work
**Goal:** lower per-asset cost, especially for no-change rescans.

Changes:
1. **Conditional size stat:**
   - In `resolveTracks()`, only call `getFileSize()` when `detectDuplicates` is enabled or when size is needed to confirm an existing row match.
   - If size is skipped, treat unchanged check as `uri + duration` match (already supported by code path when size unknown).
2. **Delta auto-scan (SDK-verified):**
   - For non-forced scans, attempt incremental discovery using `lastScanAt` with a safety overlap (e.g. 5-10 min) to catch clock/metadata edge cases.
   - Keep forced/manual scan as full scan.
   - Before implementation, verify Expo SDK 58 `expo-media-library` `Query`/`AssetField` support for modified/created-time filtering and platform behavior in the versioned docs (`https://docs.expo.dev/versions/v58.0.0/`). Do not guess API shape.
3. **Deletion handling for delta mode:**
   - Keep periodic/full reconciliation for prune correctness (e.g. manual rescan/full scan path), or run a separate lightweight prune pass.
   - Never prune on cancelled/empty/partial-failure conditions (existing safety rule).

Expected effect:
- Much faster auto rescans when little changed.
- Lower CPU/battery/native bridge overhead.

### Phase 3 — Make refresh/load incremental
**Goal:** avoid full rebuild when only a subset changed.

Changes:
1. Add an incremental refresh path in `src/lib/db/store.ts` (or a dedicated loader service) for scan publishes:
   - reload only affected media type rows (or changed IDs) and patch Zustand slices.
   - recompute derived indexes (`artists/albums`) only when relevant fields changed or recompute from current in-memory tracks cheaply.
   - avoid rerunning series sync/vault prune unless relevant inputs changed.
2. Keep `load()` full rebuild as fallback for startup, manual "refresh library", migration/repair cases, and error recovery.
3. Preserve `loadInFlight` dedupe and `enqueueDbTask` serialization.

Expected effect:
- Smaller main-thread/JS work per publish.
- Better responsiveness during scan on large libraries.

### Phase 4 — Scale list reads for very large libraries (only if needed)
**Goal:** reduce memory/CPU for browsing huge collections.

Changes:
- Introduce DB-backed query path for common list cases (media type + hidden filter + sort + search + limit/offset), using existing indexes.
- Keep `services/media-query.service.ts` as the fallback/compat engine for complex filters not yet pushed to SQL.
- Load only list-needed columns for browsing; lazy-load detail fields when opening detail screens/actions.
- Consider on-demand/visible-range missing-file checks instead of sweeping whole lists.

Expected effect:
- Lower memory footprint and faster initial list rendering on very large libraries.

## Suggested Implementation Order (PR-sized)
1. **Instrumentation + metrics** (no behavior change).
2. **Throttle/remove per-page full `load()` + remove duplicate post-scan loads**.
3. **Conditional size stat in `resolveTracks()`** (small, low risk).
4. **Load side-effect gating / light refresh path** (after measuring).
5. **Delta scan** (SDK-doc verified, feature-flagged if desired).
6. **Incremental DB refresh / DB-backed list queries** (only if metrics show need).

## Validation Checklist
- `npm run lint`
- `npm run typecheck`
- Manual smoke (device/emulator): `npx expo start` / dev build as needed.
- Maestro smoke flows (if environment available): `.maestro/smoke-tabs.yaml`, `.maestro/smoke-folders.yaml`.
- Scan scenarios to test:
  - first scan (empty DB)
  - rescan with no changes
  - rescan with added/removed files
  - cancelled scan mid-way (progress preserved, no corruption)
  - manual forced rescan
  - startup auto-scan and background return scan (throttle/coalesce behavior)
  - video thumbnail generation on/off and missing-artwork cases

## Metrics to Track
- Scan total duration (by kind and by cold/no-change/incremental).
- Time to first visible results.
- Count of `useDbStore.load()` calls per scan.
- DB queue time per task (`db:queue`) and total queue wait.
- Assets per scan: total seen, resolved, unchanged reused, metadata-extracted, thumbnails generated, pruned.
- UI responsiveness during scan (frame drops/jank observations, scan modal/progress updates).

## Risks & Guardrails
- **Do not overlap scan/load DB writes.** Keep multi-table writes serialized through `enqueueDbTask`.
- **Preserve scan coalescing/throttle semantics** (`scanMedia` in-flight join, 30s auto throttle, force bypass).
- **Preserve load dedupe** (`loadInFlight`) and fail-closed behavior on load failure (public/vault-derived views must not expose vault content).
- **Do not prune on empty/failed snapshots.** Existing rule prevents mistaking failed scan/load for deleted library.
- **Vault/series invariants:** vault pruning is destructive only when safe; series folders are built from the public snapshot only.
- **Do not mutate live store objects in query engine.** Keep `buildMediaContext` detached and playback getter pattern.
- **Expo SDK 58 API verification required** before changing media-library query/filter calls (`expo-media-library` behavior can differ by SDK/platform). Check versioned docs first.
- **No unit test runner in this repo.** Rely on lint, typecheck, and manual/Maestro smoke validation.
- **Windows/npm environment:** use `npm`/`npx` commands (no `bunx`).

## Notes
- The code already contains good foundations: paged scanning, per-page upserts, unchanged-row reuse, bounded metadata/thumbnail concurrency, DB indexes, and scan/load serialization. The main issue is orchestration (full rebuild frequency), not missing basic batching.
- The most defensible first change is Phase 1 (publish throttling + duplicate load removal) because it reduces work without changing media discovery semantics.