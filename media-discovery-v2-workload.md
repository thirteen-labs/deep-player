# Media Discovery v2 — Workload Report

Comparison of `media-discovery-v2.md` against the current codebase. Effort: S = 1-2 days, M = 3-5 days, L = 1-2 weeks. Estimates are for one developer on this repo.

## Summary

- Already in place and matching the plan: 11 items (no work).
- Partial / needs adjustment: 9 items.
- Missing / needs new build work: 12 items.
- Estimated total to reach the plan's full target: ~6-9 weeks of focused work, split into ~8 PRs. Phase 0 (baseline) and Phase 1 (publish throttling) are already mostly done; the big remaining cost is delta scanning, incremental publish, and schema migration.

## Already in place (no work needed)

1. Native discovery uses `expo-media-library` paged `Query` (`SCAN_PAGE_SIZE = 500`, `exeForMetadata()`), not recursive filesystem traversal. `src/lib/library/scan.ts` (`queryMetadataPage`).
2. SQLite is the durable store with WAL + `synchronous = NORMAL`. `src/lib/db/schema.ts`.
3. Indexes exist for `hidden/addedAt`, `mediaType`, `lastPlayedAt`, and link-table join keys. `src/lib/db/schema.ts`.
4. Batched transactional upserts (250 rows per statement, one transaction per page) via `enqueueDbTask`. `upsertTracks`, `src/lib/db/queue.ts`.
5. Unchanged-row reuse (`uri + duration + size`) skips metadata and thumbnails on rescans. `isUnchanged`, `mergeExisting`.
6. Bounded worker pools for metadata (concurrency 6) and video thumbnails (concurrency 4). `readMediaMetadataBatch`, `generateVideoThumbnails`.
7. Thumbnails and artwork cached on disk with eviction (`MAX_CACHED_IMAGES = 400`). `src/lib/library/thumbnails.ts`, `src/lib/library/cache.ts`.
8. Single global scan queue with in-flight coalescing and a 30 s auto-scan throttle per kind. `scanMedia`, `activeScan`.
9. Scan progress reporting with phases and cancellation. `src/stores/scan-progress-store.ts`.
10. Guarded pruning: only unmatched, non-hidden IDs; never on cancelled/empty/failed runs. `pruneMissingTracks`, `scan()`.
11. Fail-closed public/vault snapshot on load failure; empty snapshot never prunes. `src/lib/db/store.ts` (`load`).
12. `expo-image` is installed and used for artwork rendering.

## Partial (needs adjustment)

| Plan item | Current state | Gap | Effort |
|---|---|---|---|
| Scanning stages separated | Discovery, indexing, enrichment, publish, prune are one interleaved loop per page | No module seams; cannot schedule/cancel/checkpoint individual stages | M |
| Throttled UI publish | Already throttled (first page, every 4 pages or 4 s, final) | Plan wants publish logic in a dedicated module; current code is inline in `scan()` | S |
| Metadata concurrency 3-4 | Currently 6 | Tune down and measure; starting value mismatch | S |
| Thumbnail concurrency 2 | Currently 4 | Tune down and measure | S |
| UI never loads whole library | `useDbStore.load()` reads all tracks into Zustand; `queryMedia` slices in memory | Full in-memory model; limits 50k+ target | L |
| Detect renamed/modified files | `isUnchanged` checks uri + duration + size | Renamed file (new id) becomes a new row; old row pruned only on full sweep. Acceptable but no explicit rename handling | S |
| Exclude hidden/unwanted media | Dot-prefixed files excluded when `includeHidden` off | No other exclusion rules (folders, min size, etc.) | S |
| Scan diagnostics | `src/lib/perf` keeps a 120-record in-memory ring | No persisted counters/MMKV stats ring; no export for device benchmarking | M |
| Permission handling | Relies on expo-media-library defaults | No explicit granular permission / revoked-access handling or scope-change invalidation | M |

## Missing (needs new build work)

| Plan item | What is needed | Effort |
|---|---|---|
| Incremental / delta scanning | Query by `MODIFICATION_TIME` cutoff with overlap; advance marker only on success; full-scan fallbacks | L |
| MediaStore change notifications | Wire `MediaLibrary.addListener` as a dirty hint (Android event is empty, so reconcile, never trust it as a full change set) | M |
| Resume interrupted scans (checkpoint) | Persist `runId`, `kind`, `mode`, `lastOffset`, `lastId`, `stage`, counts in MMKV; resume only if marker consistent and checkpoint young | M |
| Schema: `dateModified` column | `ALTER TABLE tracks ADD COLUMN dateModified INTEGER NOT NULL DEFAULT 0` with guard; store provider modification time in ms | S |
| Schema: `folderPath` column | `ALTER TABLE tracks ADD COLUMN folderPath TEXT` with guard; derive from URI | S |
| Schema: `metadataStatus` column | `ALTER TABLE tracks ADD COLUMN metadataStatus INTEGER NOT NULL DEFAULT 0`; backfill existing rows as 1 when tags exist, else 0 | S |
| Schema: `scanMeta` table | Durable key/value for `lastSuccessfulSyncAt:<kind>`, `lastFullSyncAt:<kind>`, `schemaSyncVersion` | S |
| New indexes | `idx_tracks_modified`, `idx_tracks_artist`, `idx_tracks_album`, `idx_tracks_folder_path` | S |
| Migration bump | `PRAGMA user_version` 3 -> 4 in the same transaction as backfill | S |
| Background processing | Add `expo-background-task` + `expo-task-manager`; register/unregister from `SettingsRuntime`; task calls the same manager in delta mode | M |
| Incremental publish (patch mode) | Patch changed track ids in `tracks`/`publicTracks`/`hiddenTracks` instead of full `load()`; recompute `artists`/`albums` only when tag fields changed; skip vault prune and series sync unless folder-affecting rows changed | L |
| DB-backed paged list queries (conditional) | Push search/filter/sort/limit/offset to SQLite using existing indexes; visible-range missing-file checks | L |
| Custom Kotlin MediaStore module (conditional) | Only if profiling shows expo-media-library is a hard ceiling | L |

## Schema gap detail

| Plan column / index | Exists today? |
|---|---|
| `id` (PK) | Yes |
| `uri` | Yes |
| `filename` | No (derived from title/uri) |
| `title` | Yes |
| `artist` | Yes |
| `album` | Yes |
| `duration` (ms) | Yes (`durationMs`) |
| `size` | Yes |
| `mime_type` | Yes (`mimeType`) |
| `media_type` | Yes (`mediaType`) |
| `date_added` | Yes (`addedAt`) |
| `date_modified` | No |
| `folder_path` | No |
| `thumbnail_uri` | Partial (`artworkUri`) |
| `metadata_status` | No |
| `idx_media_type` | Yes (`idx_tracks_mediaType`) |
| `idx_media_artist` | No |
| `idx_media_album` | No |
| `idx_media_modified` | No |

## Package gap

| Package | Plan | Installed today? |
|---|---|---|
| `expo-media-library` | Keep | Yes |
| `expo-sqlite` | Keep | Yes |
| `expo-file-system` | Update | Yes |
| `expo-image` | Keep | Yes |
| `expo-background-task` | Add | No |
| `expo-task-manager` | Add | No |
| `react-native-mmkv` | Keep | Yes |
| `@shopify/flash-list` | Keep | Yes |

Run `npx expo install expo-background-task expo-task-manager`, then `npx expo install --fix` and `npx expo-doctor` before Phase 4.

## What the plan asks that is already done better than the plan

- The plan's "throttled publish" target is already implemented in `scan()` (Phase 1 of the older `scan-optimization.md` is landed). No rework needed there; just module extraction.
- The plan's `ON CONFLICT` rules (keep larger size, existing artwork/local URI, original addedAt) are already implemented in `UPSERT_CONFLICT`.

## Risks and guardrails to preserve during the work

- Keep all multi-table writes serialized through `enqueueDbTask`; a scan overlapping a load is the known app-breaking failure mode.
- Public snapshot must fail closed; generated series folders must never include vault titles.
- Every new column needs an `ALTER TABLE` guard in `getDb()`; never rebuild or drop `deep-player.db`.
- Verify any Expo MediaLibrary / Task API against `https://docs.expo.dev/versions/v58.0.0/` before implementation.
- No unit test runner exists; rely on `npm run lint`, `npm run typecheck`, device runs, and Maestro smoke flows.

## Recommended next PR (smallest high-value step)

Phase 0 + Phase 1 from `media-discovery.md`: extract the existing stages into `src/lib/media-engine/*` behind the `scan.ts` facade without changing outcomes, add per-stage counters to `src/lib/perf`, and tune metadata/thumbnail concurrency from 6/4 to 3-4/2 behind measured numbers. This is the lowest-risk step that unblocks delta work and gives the baseline numbers the rest of the plan needs. Do not start delta scanning before this lands.