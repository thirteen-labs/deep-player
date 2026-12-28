# Media engine

## Overview

Owns the file scan pipeline behind the `src/lib/library/scan.ts` facade: paginated `expo-media-library` discovery, URI resolution, SQLite upserts, deferred enrichment, pruning, checkpoints, and incremental publishing to the library store. Scans read provider metadata and SQLite, never the live library store as a source of truth.

## Key files

| File | Owns |
|---|---|
| `src/lib/media-engine/scan-manager.ts` | Scan orchestration, throttling, coalescing, checkpoints, publish cadence, cancel handling |
| `src/lib/media-engine/discovery.ts` | Provider page queries, hidden asset rule, dedupe key, URI resolution, unchanged checks |
| `src/lib/media-engine/indexer.ts` | Batched upsert with conflict merge, prune deletes, pending enrichment pages |
| `src/lib/media-engine/enrichment.ts` | Deferred tag extraction, video thumbnails, and file size stats in keyset batches |
| `src/lib/media-engine/publish.ts` | `publishFull`, `publishPatch`, `publishRemoved`, `publishDerived`; re-exports the invalidation bus |
| `src/lib/media-engine/reconcile.ts` | `decidePrune`: hidden, skipped, and unseen rules |
| `src/lib/media-engine/checkpoint.ts` | MMKV checkpoint read, write, and clear with an age limit |
| `src/lib/media-engine/change-observer.ts` | Media library listener that schedules a debounced delta scan |
| `src/lib/media-engine/background.ts` | Background task registration for `deep-player-background-scan` |
| `src/lib/media-engine/sync-meta.ts` | SQLite `scanMeta` markers for delta sync |
| `src/lib/media-engine/types.ts` | `ScanMode`, `ScanKind`, `ScanCheckpoint` |
| `src/lib/library/scan.ts` | Public facade imported by callers |

## Conventions

- Import scan entry points from `@/lib/library/scan`; implementation lives under `src/lib/media-engine/`.
- All scan database writes go through `indexer.ts` and `sync-meta.ts`, which serialize through `enqueueDbTask`.
- Discovery starts with a small first page (`FIRST_PAGE_SIZE = 100`) for fast first results, then uses `SCAN_PAGE_SIZE = 500` with one page lookahead.
- `shouldPublish` publishes changed rows incrementally during a scan. Enrichment then runs in batches of 100 and publishes each batch.
- Delta scans use the `lastSuccessfulSyncAt` marker with a 10 minute overlap. Missing markers and limited media permission force a full scan.
- Enrichment tracks `metadataStatus`: `0` pending, `1` enriched, `2` unavailable. Rows left pending by a cancelled run resume on the next scan.
- Pruning runs only on a completed full scan with at least one found asset. Hidden rows, seen ids, and skipped ids are never pruned.
- Checkpoints are best effort, written at most every 2 seconds, reused only when mode, kind, and marker match, and expire after 10 minutes.

## Gotchas

- `expo-media-library` duration is already in milliseconds on Android and iOS. Use `msDuration` and do not multiply again.
- Hidden provider assets are detected by a dot prefixed filename (`isHiddenAsset`), unless the user enabled hidden files in settings.
- `vaultFolderKey` is derived during discovery with `folderKeyFromUri`; `null` means an opaque URI and stays public.
- Provider page events are not a complete change set (Android can emit an empty event). `change-observer.ts` only schedules a debounced delta scan after 5 seconds.
- `scanMedia` throttles non forced scans for 30 seconds, coalesces a matching active scan, and serializes every scan through one promise queue.
- Background scan tasks need a development build. Expo Go skips registration with a warning.
- Unchanged provider rows skip URI resolution and tag reads. A provider filename mismatch still backfills `filename` without a URI lookup.
- File size stats use `File.size` during deferred enrichment because `File.info()` adds permission and timestamp work.

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
