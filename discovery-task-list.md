# Discovery Task List

Ordered implementation tasks for the Media Discovery v2 plan. Each task is PR-sized. Check off as done. Gates for every task: `npm run lint` and `npm run typecheck`.

**Next plan:** [Instant File Discovery Engine: Next Plan](instant-discovery-next-plan.md) carries the instant discovery finalization from the completed pass 1 into device benchmarking and the conditional scale work.

## Phase 0 — Baseline (mostly done)

- [x] Extract scan stages into `src/lib/media-engine/*` behind the `src/lib/library/scan.ts` facade.
- [x] Add per-stage counters to `src/lib/perf` usage (pages, seen, resolved, reused, tagged, pruned, publishes).
- [x] Tune starting concurrency (metadata 6→4, thumbnails 4→2).
- [x] Add a bounded MMKV stats ring for device benchmarking and export.
- [ ] Record before/after numbers on a real device: cold start, no-change rescan, added/removed files.

Exit: baseline numbers exist for cold start, no-change rescan, and changed-file rescan.

## Phase 1 — Split the pipeline (done)

- [x] Move stages into `src/lib/media-engine/*` and keep `scan.ts` as facade.
- [x] Preserve identical library results.
- [x] Per-stage timings visible via perf.

Exit: lint + typecheck pass; identical library results.

## Phase 2 — Schema + delta

- [x] Add `dateModified` column to `tracks` (ALTER guard in `getDb()`).
- [x] Add `folderPath` column to `tracks` (ALTER guard).
- [x] Add `metadataStatus` column to `tracks` (ALTER guard); backfill existing rows as 1 when tags exist, else 0.
- [x] Create `scanMeta` table (key/value) in `src/lib/db/schema.ts`.
- [x] Add indexes: `idx_tracks_modified`, `idx_tracks_artist`, `idx_tracks_album`, `idx_tracks_folder_path`.
- [x] Bump `PRAGMA user_version` from 3 to 4 in the same transaction as backfill.
- [x] Implement delta query: read `lastSuccessfulSyncAt` from `scanMeta`, compute cutoff with 5-10 min overlap, query `gte(MODIFICATION_TIME, cutoff)` per kind, paged, ordered by modification time.
- [x] Advance the marker only on success; leave it unchanged on cancel/failure.
- [x] Implement ID-only delete sweep (`sweepDeletes` in scan-manager, uses `collectAllAssetIds`); run on demand.
- [x] Treat hidden/skipped/unreadable/out-of-scope ids as seen; never prune them.
- [x] Add MMKV checkpoint per run (`runId`, `kind`, `mode`, `lastOffset`, `lastId`, `stage`, counts); resume only if marker consistent and checkpoint young.
- [x] Full-scan fallbacks: first launch (no marker), forced rescan, limited permission scope.
- [x] Invalidate delta state on limited permission scope (`accessPrivileges: 'limited'` forces full run).

Exit: no-change rescan measurably cheaper; added/renamed/removed files reconcile; cancelled run resumes safely.

## Phase 3 — Incremental publish

- [x] Add patch mode (`useDbStore.patchTracks`): refresh only changed track ids in `tracks`, `publicTracks`, `hiddenTracks`.
- [x] Recompute `artists`/`albums` only when tag fields changed (currently always).
- [x] Keep vault stale-prune and `syncSeriesFolders()` to a single final `load()` at scan end.
- [x] No redundant post-scan `load()` in `use-library-scan.ts` or `settings-runtime.tsx`.
- [x] Keep `load()` full rebuild for cold start, manual refresh, migration, error recovery.

Exit: faster time-to-first-list; vault/series invariants hold; no stale rows.

## Phase 4 — Observer + background

- [x] Add MMKV dirty flag (`mediaDirty`).
- [x] Implement `src/lib/media-engine/change-observer.ts` with `MediaLibrary.addListener` → dirty flag + debounced reconcile request.
- [x] Implement `src/lib/media-engine/background.ts` with task definition/registration helpers.
- [x] Install `expo-background-task` and `expo-task-manager` via `npx expo install`.
- [x] Register/unregister background task from `SettingsRuntime` (gated by settings).
- [x] Keep `TaskManager.defineTask` at module/global scope.
- [x] Background task calls the same scan manager in delta mode; share single-flight with foreground.
- [ ] Verify with `triggerTaskWorkerForTestingAsync()` in a dev build.

Exit: dev build runs a delta reconcile via background task; no duplicate scans with foreground.

## Phase 5 — Scale (conditional)

- [ ] DB-backed paged list queries using existing indexes (search/filter/sort/limit/offset).
- [ ] Visible-range missing-file checks instead of whole-list sweeps.
- [ ] FTS5 only if search profiling demands it.

Exit: bounded memory on 50k+ library; FlashList stays smooth.

## Phase 6 — Native MediaStore module (conditional)

- [ ] Build an Expo Module with direct MediaStore pagination/change callbacks only if profiling shows a hard ceiling.
- [ ] Measure improvement over the managed path; no regression in permission handling.

Code-side status: deferred. No Phase 0 baseline numbers exist yet, so the plan's conditional gate ("only if profiling shows a hard ceiling") is not met. The discovery seam is already isolated in `src/lib/media-engine/discovery.ts` (`queryMetadataPage`, `collectAllAssetIds`, `resolveTracks`), so a native provider can be swapped in later without touching scan-manager. No native code added (guardrail: do not introduce native code before measuring).

Exit: measured improvement; no regression.

## Pre-device audit fixes (code side)

- [x] Throttled publish now uses `patchTracks` instead of full `load()` (was regressed to `load()`).
- [x] Final `publishFull()` runs when any change occurred (vault/series sync no longer skipped after incremental publishes).
- [x] Checkpoint persists `seenIds` (was omitted).
- [x] `readCheckpoint` requires a fresh `savedAt` (age guard now enforced).
- [x] `mergeExisting` preserves `metadataStatus`.
- [x] Startup/foreground scans use delta mode (falls back to full when no marker).
- [x] Change observer clears dirty flag only after the delta reconcile finishes.

## Guardrails (apply to every task)

- Keep all multi-table writes serialized through `enqueueDbTask`.
- Public snapshot fails closed; generated series folders never include vault titles.
- Every new column needs an ALTER guard in `getDb()`; never rebuild or drop `deep-player.db`.
- Verify Expo MediaLibrary/Task APIs against `https://docs.expo.dev/versions/v58.0.0/` before implementation.
- No unit test runner; rely on lint, typecheck, device runs, Maestro smoke flows.
- Use npm/npx, never bunx.
- Do not start Phase 4 before Phase 2's delta path is proven; do not start Phase 5/6 without Phase 0 numbers.