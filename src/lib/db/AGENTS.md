# Database subsystem

## Overview

Owns the SQLite store for Deep Player: schema, migrations, the shared database handle, and the Zustand store that holds tracks, folders, playlists, and playback state. All media metadata and user data live here; presentation state (sort, filter, layout) lives in `src/features/media-lists/`.

## Key files

| File | Owns |
|---|---|
| `src/lib/db/schema.ts` | Database name, table schema, migrations, `getDb()` handle |
| `src/lib/db/store.ts` | Zustand store: tracks, folders, playlists, playback, vault folders, public/vault snapshots |
| `src/lib/db/queue.ts` | `enqueueDbTask`, serializes scan/load writes |
| `src/lib/db/invalidation.ts` | Dependency free invalidation bus and invalidation epoch for paged read caches |

## Conventions

- All writes that touch several tables go through `enqueueDbTask` so a scan and a library load never overlap.
- The store keeps two views: `tracks` (everything) and `publicTracks` (tracks minus vault folder contents). Ordinary screens read `publicTracks`; vault screens read `getVaultTracks` behind the lock.
- Playback progress is persisted to SQLite and mirrored in MMKV (`src/lib/storage/playback-cache.ts`); the newer timestamp wins on load.
- Tracks are upserted with `ON CONFLICT`, keeping the larger size and the existing artwork/local URI.
- Store mutations that change indexed rows or playback history call `emitInvalidation()` so paged read snapshots and hooks refresh.
- Paged SQLite reads follow the snapshot contract in `src/features/media-lists/services/paged-media-query.service.ts`: one `(id, sortKey)` snapshot per invalidation epoch, then fetch pages by ID.
- `flushPlaybackCacheToDb()` must run before `lastPlayedAt` sorted SQL reads so MMKV progress is not stale.

## Gotchas

- A failed library load still sets `isLoaded: true` with an error and empties the public snapshot so a failed load never exposes the vault.
- Vault rows are pruned only when the library is non-empty; an empty snapshot never prunes, to avoid mistaking a failed scan for a deleted library.
- Generated series folders are built from the public snapshot only, so vault titles cannot leak through a folder name.
- `load` shares one in-flight promise; several tabs mounting at once reuse it instead of re-reading the whole library.
- Hidden tracks stay in the database and are excluded from `tracks`/`publicTracks`; they remain in playlists and folders.
- Adding a column means adding an `ALTER TABLE` guard in `getDb()` like the existing `localUri`, `size`, and `hidden` checks.
- Migration 5 backfills `vaultFolderKey` using `folderKeyFromUri` and adds `playCount`; schema changes still ride on additive `ALTER TABLE` guards in `getDb()`.

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._