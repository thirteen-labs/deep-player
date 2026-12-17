# Deep Player — Media Discovery Plan (DeepScan Engine)

**Product:** Deep Player
**Document type:** Engineering plan / architecture proposal
**Status:** Proposed — 2026-12-17
**Related:** `scan-optimization.md` (keep its findings; this plan widens the scope from "optimize the scan loop" to "own the whole discovery pipeline"). No code in this document has been implemented yet.

---

## 0. The one rule

> The UI never scans the device to display the library. It reads an existing SQLite index immediately; background discovery updates that index.

Everything below is in service of that rule: **separate discovery from enrichment, make SQLite the source of truth, and treat MMKV as scan state only.**

---

## 1. Current implementation (verified against the working tree)

| Concern | Today | Where |
| --- | --- | --- |
| Device discovery | `Query().eq(MEDIA_TYPE).orderBy(CREATION_TIME).limit(500).offset(n).exeForMetadata()` — paged, cheap metadata only | `src/lib/library/scan.ts` (`queryMetadataPage`, `scan`) |
| URI / size resolution | `Asset.getUri({ version: ORIGINAL })` and `File(uri).info()` in batches of 64, with a fast path that reuses stored `uri + duration` for unchanged rows | `resolveTracks` |
| Enrichment | Tag/artwork extraction with `readMediaMetadataBatch` (concurrency 6); video thumbnails with `generateVideoThumbnails` (concurrency 4), only for changed/new items | `src/lib/metadata.ts`, `src/lib/library/thumbnails.ts` |
| Durability | Multi-row `INSERT ... ON CONFLICT` upserts, 250 rows per statement, one transaction per page, serialized by `enqueueDbTask` | `upsertTracks`, `src/lib/db/queue.ts` |
| Deletes | Prune only unmatched, non-hidden IDs; never on cancelled/empty/failed runs | `pruneMissingTracks`, `scan()` |
| Scan orchestration | Global `scanQueue`, in-flight coalescing, 30 s throttle, `force` bypass, MMKV `lastScanAt:<kind>` | `scanMedia`, `src/lib/storage/mmkv.ts` |
| Publish to UI | Already throttled (first page, then every 4 pages or 4 s, plus final) — **Phase 1 of `scan-optimization.md` is already landed** | `scan()` lines ~388–517 |
| Store hydration | `useDbStore.load()` does a full rebuild: visible + hidden tracks, vault prune, series sync, folders, relations, playback merge, artist/album indexes | `src/lib/db/store.ts` |
| List queries | In-memory `queryMedia()` (search/filter/sort/slice) over `publicTracks`, 250 ms debounce | `src/features/media-lists/services/media-query.service.ts`, `hooks/useMediaQuery.ts` |
| Triggers | Startup, foreground return, tab mount (module-scope once flags), manual rescan | `src/features/settings/runtime/settings-runtime.tsx`, `src/hooks/use-library-scan.ts`, `src/app/(tabs)/music.tsx`, `src/app/(tabs)/videos.tsx` |
| Storage | `deep-player.db` with WAL + `synchronous = NORMAL`; indexes on `hidden/addedAt`, `mediaType`, `lastPlayedAt`, and link tables | `src/lib/db/schema.ts` |

**What is already good:** paged discovery, cheap `exeForMetadata()`, unchanged-row reuse, bounded worker pools, batched transactional upserts, per-page durability, guarded pruning, single-flight scans, serialized DB queue, WAL, throttled publishes, and `expo-image`/cached thumbnails. This plan builds on those rather than replacing them.

## 2. Remaining bottlenecks (ranked)

1. **No delta path.** Every automatic and manual scan walks the entire MediaStore result set. Unchanged files still cost a query row, a dedupe check, and (usually) an `existingById` lookup; a no-change rescan is not cheap.
2. **Full store rebuild on publish.** `load()` rebuilds tracks, vault, series folders, relations, indexes, and playback even when one video changed.
3. **Discovery, indexing, enrichment and publishing are one loop.** There is no seam to schedule, cancel, checkpoint, or measure individual stages.
4. **No durable change signal.** `MediaLibrary.addListener` is not wired in. On Android its event is empty and `hasIncrementalChanges` is always `false` (SDK 58 verified), so it can only mean "something changed, reconcile."
5. **No resume checkpoint.** Completed pages are durable in SQLite, but where a run stopped is not recorded; the next run starts at offset 0.
6. **In-memory query model.** Filter/sort/search operates on full arrays; memory and CPU grow linearly with library size. Acceptable today, limiting at 50k+.
7. **No persisted diagnostics.** `src/lib/perf` keeps a 120-record in-memory ring; there is no scan counters/export for device benchmarking.
8. **No scheduled background work.** Foreground/startup triggers only; nothing runs while the app is inactive.

---

## 3. Target architecture

```
Native media provider (Android MediaStore / iOS Photos)
   |  cheap paged metadata: id, uri, filename, mime, duration, size*, created/modified
   v
+---------------------------------------------------------------+
| DeepScan Engine                        src/lib/media-engine/    |
|                                                               |
|  discovery -> indexer -> enrichment -> publish -> reconcile    |
|       ^             ^          ^           ^          ^        |
|       +--- scan-manager: single-flight, cancel, checkpoint ----+
|       +--- change-observer: dirty signal (not source of truth)-+
|       +--- background task: deferred delta reconcile ---------+
+---------------------------------------------------------------+
   |                    |                        |
   v                    v                        v
SQLite                MMKV                  useDbStore
deep-player.db        scan state only       normalized, patched
source of truth       (cursor, dirty,        (tracks, views,
WAL + indexes         stats ring)            indexes, playback)
                                                   |
                                                   v
                             UI: Music / Videos / Folders / Albums /
                             Artists / Playlists — FlashList + expo-image
```

**Read path:** screens mount → `useDbStore.load()` / cached snapshot → render. No native media call is on the critical path.
**Write path:** engine discovers → writes SQLite → publishes a small patch to the store → lists re-render.

## 4. Engine module layout

New code lives outside `src/app/`; files are kebab-case. When two callers share a stable contract, extract a small helper instead of copying (see `docs/specs/0001-code-reuse-standard.md`).

| Proposed file | Responsibility |
| --- | --- |
| `src/lib/media-engine/types.ts` | `ScanMode = 'full' | 'delta'`, `ScanKind`, `Stage`, `ScanCheckpoint`, `ScanStats`, `PublishMode` |
| `src/lib/media-engine/discovery.ts` | Paged `Query` reads, hidden/exclusion filtering, dedupe, seen/skipped ID sets. No metadata reads, no thumbnails. |
| `src/lib/media-engine/indexer.ts` | Batched upsert/prune via `enqueueDbTask`; owns the single DB writer and conflict rules. |
| `src/lib/media-engine/enrichment.ts` | On-demand tags/artwork and thumbnails with bounded pools; writes `metadataStatus`. |
| `src/lib/media-engine/publish.ts` | Full vs. patch publication to `useDbStore`; throttling lives here, not in `scan.ts`. |
| `src/lib/media-engine/reconcile.ts` | Add/update/rename/delete decisions from `seenIds` + `skippedIds` + stored rows; all prune guardrails here. |
| `src/lib/media-engine/change-observer.ts` | `MediaLibrary.addListener` → MMKV dirty flag + debounced reconcile request. |
| `src/lib/media-engine/scan-manager.ts` | Orchestrates stages; owns queue/coalescing/throttle/cancel/checkpoint; replaces the body of `scanMedia`. |
| `src/lib/media-engine/diagnostics.ts` | Stage counters and bounded MMKV stats ring; feeds `src/lib/perf` and diagnostics export. |
| `src/lib/media-engine/background.ts` | Task definition/registration helpers only; registration calls stay behind `SettingsRuntime`. |

`src/lib/library/scan.ts` stays as a thin compatibility facade (`scanLibrary`, `scanVideos`, `scanMedia`) so existing callers do not all change in one PR.

## 5. The five stages

### Stage 1 — Discovery (cheap, native, paginated)
- One `Query` per media kind, `limit(500)`, ordered by modification time for delta runs and creation time for full runs.
- Fields only: id, filename, MIME type, duration, dimensions, creation/modification time, favorite. **No `getAssetInfoAsync()` per asset, no `getUri()`/`stat()` during discovery.**
- Resolve URIs only for rows that are new/changed by id + duration + modification time, in wide batches, and cache the result in SQLite.
- Exclude dot-prefixed files when `includeHidden` is off, but keep their IDs in `seenIds` so they are never pruned.
- Keep dedupe by `uri|size|duration` (existing rule) and separate audio/video passes.

### Stage 2 — Indexing (one batched writer)
- Reuse the current 250-row multi-row upsert inside one transaction per page through `enqueueDbTask`.
- Upsert key is the **provider asset id**, never a filesystem path or URI. URIs may change; ids are stable within the provider database.
- `ON CONFLICT` preserves user-owned state: `favorite`, `hidden`, `addedAt`, `artworkUri`, `localUri`, larger `size`/dimensions (already implemented; keep it).
- Store new `dateModified`, `folderPath`, and `metadataStatus` columns (Section 7).
- Deletes are decided by `reconcile.ts` and executed here, never by a page loop.

### Stage 3 — Enrichment (bounded, on demand)
- Only for rows with missing tags/artwork or `metadataStatus = 0`.
- Starting concurrency: **metadata 3–4**, **thumbnails 2**, **DB writes 1 batched writer**, **UI updates batched**. These are experiment starting points, not device-independent limits; tune from measured counters.
- Priority: currently visible / recently played items first, then the rest. Work is cancelable between items.
- Artwork and thumbnails remain cached on disk with the existing `expo-image` + cache-eviction path; do not generate every thumbnail before the list is visible.
- Persist `metadataStatus` so an interrupted enrichment resumes without re-reading tags.

### Stage 4 — Presentation (immediate)
- Screens read `publicTracks` / `video` slices from SQLite via `useDbStore` and render with FlashList.
- Publish small patches by ID after each throttled batch; keep the full `load()` for cold start, manual "refresh", schema migration, and error recovery.
- Keep playbacks positions in MMKV mirror + SQLite (`lastPlayedAt` wins), already implemented.

### Stage 5 — Synchronization (reconcile, never rebuild)
- Incremental runs reconcile inserts/updates/deletes against stored rows and MediaStore ids.
- Full runs remain the correctness backstop: first launch, forced rescan, schema/permission scope change, oversized or repeated-failed delta, or operator choice.
- Change observer marks dirty; background task performs a **delta** reconcile; foreground startup performs another bounded delta.
- Background work and foreground scans share the same single-flight manager — no independent scanning services.

---

## 6. Delta scanning and change detection

SDK 58 verification (docs fetched before writing this plan):
- `AssetField.MODIFICATION_TIME` exists and `Query` supports `gte/lt/lte/orderBy/limit/offset`. Timestamps are **seconds**, matching the current `creationTime * 1000` conversion in `metadataToTrack`.
- `Query.exeForMetadata()` is the cheap read path already in use.
- `MediaLibrary.addListener` fires on Android but with an empty event; `hasIncrementalChanges` is always `false` on Android. iOS can provide inserted/deleted/updated IDs. The event is therefore a **hint**, never the full truth.

**Algorithm**
1. Read durable marker `lastSuccessfulSyncAt` (SQLite `scanMeta`, fallback MMKV) and compute `cutoff = lastSuccessfulSyncAt - overlap` (start with 5–10 minutes).
2. Query `gte(AssetField.MODIFICATION_TIME, cutoff)` per media kind, paged and ordered by modification time; feed rows through Stages 2–4.
3. For deletes, run a periodic **ID-only cheap sweep** (`exeForMetadata()` with no URI/stat/metadata work) and diff ids against `tracks`. Do this on full runs, on dirty events, and on a daily cadence — not on every delta tick.
4. Treat ids that were hidden, skipped, unreadable, or outside granted permission scope as seen; never prune them.
5. On success, advance the marker atomically with the last upserted page; on cancel/failure, leave it unchanged so the overlap covers the gap.
6. Claim and persist an MMKV checkpoint per run (`runId`, `kind`, `mode`, `lastOffset`, `lastId`, `stage`, counts). On startup, resume only a checkpoint younger than a chosen TTL and only if the marker is still consistent; otherwise start a fresh full run.

**Permission scope changes:** `accessPrivileges: 'limited'` (Android 14+ / iOS) or revoked granular audio/video permissions invalidate delta state — mark `full` required and keep the existing index visible.

**Background:** add `expo-background-task` + `expo-task-manager`. The task calls the same `scan-manager` in delta mode; WorkManager minimum interval is 15 minutes and execution is deferrable/battery-and-network constrained, so it is a housekeeping path, not an immediate one. Register/unregister from `SettingsRuntime` (settings screens never call native modules); `TaskManager.defineTask` must be at module/global scope. Keep foreground triggers as the responsiveness path.

---

## 7. SQLite changes

Columns to add with `ALTER TABLE` guards in `getDb()` (same pattern as `localUri`/`size`/`hidden`):

```sql
ALTER TABLE tracks ADD COLUMN dateModified INTEGER NOT NULL DEFAULT 0;
ALTER TABLE tracks ADD COLUMN folderPath TEXT;
ALTER TABLE tracks ADD COLUMN metadataStatus INTEGER NOT NULL DEFAULT 0;
```

- `dateModified` stores provider modification time in **milliseconds** (consistent with `addedAt`).
- `folderPath` is derived from the URI for Folders/Exclusions/browser grouping; never used as a primary key.
- `metadataStatus`: `0` = pending, `1` = enriched, `2` = unavailable/failed. Backfill existing rows as `1` when tags exist, else `0` — but do not force a mass re-extraction on upgrade.

New indexes:

```sql
CREATE INDEX IF NOT EXISTS idx_tracks_modified ON tracks(dateModified DESC);
CREATE INDEX IF NOT EXISTS idx_tracks_artist ON tracks(artist);
CREATE INDEX IF NOT EXISTS idx_tracks_album ON tracks(album, artist);
CREATE INDEX IF NOT EXISTS idx_tracks_folder_path ON tracks(folderPath);
```

Small durable sync table:

```sql
CREATE TABLE IF NOT EXISTS scanMeta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
-- keys: lastSuccessfulSyncAt:<kind>, lastFullSyncAt:<kind>, schemaSyncVersion
```

Bump `PRAGMA user_version` from 3 to 4 in the same transaction as the backfill. WAL and `synchronous = NORMAL` stay.

**Invariants to preserve:** fail-closed public/vault snapshots on load failure; empty snapshot never prunes; hidden rows never pruned; no prune on cancelled/empty/failed runs; series folders derived from public tracks only; all multi-table writes through `enqueueDbTask`.

---

## 8. State publication

- Add `publishMode: 'full' | 'patch'` to the manager. `patch` reloads only changed track ids from SQLite and replaces those objects in `tracks`, `publicTracks`, and `hiddenTracks` (objects are immutable; the query engine's WeakMap cache depends on that).
- Recompute `artists`/`albums` only when tag fields changed; skip vault stale-prune and `syncSeriesFolders()` unless folder-affecting rows changed. Do both once at scan end.
- Remove redundant `load()` after `scanMedia()` in `src/hooks/use-library-scan.ts` when the scan already published. Keep the settings effect for smart-folder changes and keep tab-mount hydration — those are separate concerns.
- Keep `loadInFlight` dedupe and the fail-closed catch block exactly as-is.

---

## 9. Concurrency and scheduling

| Operation | Starting setting | Enforcement |
| --- | --- | --- |
| Metadata extraction | 3–4 workers | `readMediaMetadataBatch` / `mapLimit` |
| Thumbnail generation | 2 workers | `generateVideoThumbnails` |
| Database writes | 1 batched writer | `enqueueDbTask` + transaction per page |
| UI updates | Batched, throttled (first page, every 4 pages or 4 s, final) | `publish.ts` |
| Scans | 1 global scan; matching requests coalesce | existing `scanQueue` / `activeScan` |
| Background + foreground | 1 shared manager, dirty flag if a run is already active | MMKV `scanActive` with TTL |

Cancellation is checked between pages, between URI batches, between enrichment items, and before prune/publish. A cancelled run keeps already-persisted pages and never prunes.

---

## 10. Dependency strategy

**Add (npm/npx, Windows environment — no `bunx`):**

```bash
npx expo install expo-background-task expo-task-manager
npx expo install --fix
npx expo-doctor
```

SDK 58 docs list `expo-background-task` at `~58.0.15`; let `npx expo install` pick the compatible versions rather than pinning by hand. CNG applies the iOS `UIBackgroundModes`/`BGTaskSchedulerPermittedIdentifiers` config at prebuild — **do not hand-edit `ios/` or `android/`**. Full validation needs a development build: MMKV's native module is absent in Expo Go.

**Keep:** `expo-media-library`, `expo-sqlite`, `expo-file-system`, `expo-image`, `react-native-mmkv`, `zustand`, `@shopify/flash-list`, `@obsidian_north/nexa-metadata`, `expo-video-thumbnails`.

**Defer until profiling justifies it:** Kotlin Expo Module for direct MediaStore queries + `ContentObserver`, SQLite FTS5, native thumbnail pipeline, additional state library, filesystem scanner, replacing SQLite/MMKV/FlashList. Packages alone do not make scanning faster; the stage separation and delta path do.

---

## 11. Implementation order (PR-sized)

| Phase | Work | Exit criteria |
| --- | --- | --- |
| **0. Baseline** | Extend `src/lib/perf` usage with stage counters (pages, seen, resolved, reused, tagged, thumbnails, pruned, publishes, queue wait); bounded MMKV diagnostics ring. No behavior change. | Before/after numbers for cold start, no-change rescan, added/removed files, on a real device. |
| **1. Split the pipeline** | Move stages into `src/lib/media-engine/*`; keep `scan.ts` facade; preserve exact outcomes. Add per-stage timing. | Identical library results; stage timings visible; lint + typecheck pass. |
| **2. Schema + delta** | Add columns/indexes/`scanMeta`, migration `user_version = 4`; implement delta query with overlap, ID-only delete sweep, checkpoint/resume, full-scan fallbacks. | No-change rescan measurably cheaper; added/renamed/removed files reconcile; cancelled run resumes safely. |
| **3. Incremental publish** | `publish.ts` patch mode; gate heavy `load()` side effects; remove duplicate post-scan `load()` calls. | Faster time-to-first-list; vault/series invariants hold; no stale rows in lists. |
| **4. Observer + background** | MMKV dirty flag, `change-observer.ts`, `background.ts`, task registration gated by settings inside `SettingsRuntime`. | `triggerTaskWorkerForTestingAsync()` (dev) runs a delta reconcile; no duplicate scans with foreground. |
| **5. Scale (conditional)** | DB-backed paged list queries using existing indexes; visible-range missing-file checks; FTS5 only if search profiling demands it. | Bounded memory on a 50k+ library; FlashList stays smooth. |
| **6. Native MediaStore module (conditional)** | Expo Module with direct MediaStore pagination/change callbacks, only if expo-media-library profiling shows a hard ceiling. | Measured improvement over the managed path; no regression in permission handling. |

Do not start Phase 4 before Phase 2's delta path is proven, and do not start Phase 5/6 without Phase 0 numbers.

## 12. Performance targets (benchmark goals, not guarantees)

| Metric | Target | Measurement |
| --- | --- | --- |
| Cached library display | < 300 ms | `perfMeasure` from mount to first FlashList render |
| Initial scan | Minimize; benchmark per device | `scan:*` stage counters + total wall time |
| Incremental scan | < 2 s for small changes | Delta run counters from Phase 0 |
| UI responsiveness | No scan-induced freezes | Visual jank check + main-thread work observation during scan |
| Database queries | Indexed and paginated | `EXPLAIN QUERY PLAN` on hot queries; no full table sort |
| Memory | Bounded, independent of library size | `perfSampleMemory` + dev-build memory profiling on large library |

## 13. Explicitly not doing

- Storing thousands of media objects in MMKV (state/counters only).
- Recursive `/storage/emulated/0` traversal or any generic filesystem scanner.
- `getAssetInfoAsync()` / per-asset `getUri()` + `stat()` during initial discovery.
- Updating Zustand once per discovered file.
- Generating all thumbnails before showing the library.
- Loading the entire library into memory for every query (Phase 5 addresses this if metrics justify it).
- Multiple independent scanning services or overlapping full scans.
- Trusting a MediaStore change event as a complete change set (especially on Android).
- Pruning on empty/failed/cancelled snapshots or guessing that a URI is a permanent id.
- Hand-editing generated native folders or introducing a second state library.

## 14. Validation

Gates: `npm run lint`, `npm run typecheck`, `npx expo-doctor`.
Device flows: `npm run android` (dev build), `npx maestro test .maestro/smoke-tabs.yaml`, `npx maestro test .maestro/smoke-folders.yaml`.

Scenarios to exercise after each phase:
1. First launch, empty DB — full scan with visible progress.
2. Rescan with no changes — delta path, no full enrichment.
3. Add / rename / modify / delete media — reconciliation correct, tags refreshed only on changed rows.
4. Cancel mid-scan — partial pages kept, no prune, checkpoint resumes on next launch.
5. Manual forced rescan — full correctness fallback.
6. Startup + foreground-return triggers — throttle/coalescing unchanged.
7. Granular permission change / revoked access — index retained, full rescan required, no crash.
8. Hidden and inaccessible files — counted as seen, never pruned.
9. Background task trigger in dev build — single-flight with a foreground scan.
10. Large library — smooth FlashList scrolling, bounded memory.

## 15. Risks and decisions owed

- **Serialization:** keep all multi-table work in `enqueueDbTask`; a scan overlapping a load is the known app-breaking failure mode.
- **Vault safety:** public snapshot must fail closed; generated series folders must never include vault titles.
- **Schema changes:** every new column needs an `ALTER TABLE` guard; never rebuild or drop `deep-player.db`.
- **SDK drift:** verify any Expo MediaLibrary/Task API against `https://docs.expo.dev/versions/v58.0.0/` before implementation; do not code from memory.
- **No unit test runner:** rely on lint, typecheck, perf counters, device runs, and Maestro smoke flows.
- **Open questions:** prune cadence for the ID-only sweep; exact overlap window per device; whether to add a settings toggle for background sync (and where it sits in the settings registry); threshold library size that triggers Phase 5; which device/profile proves the need for Phase 6.
