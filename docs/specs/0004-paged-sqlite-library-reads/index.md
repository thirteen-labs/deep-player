# 0004. Paged SQLite library reads

**Date**: 2026-12-27
**Status**: Accepted

## Summary

This decision moves the two largest flat lists, Music Songs and Videos All, from holding the whole library in React state to reading pages from SQLite. SQLite returns small rows of sort keys, JavaScript applies the exact sort the app uses today, and then SQLite fetches only the full rows for the requested page. Two new columns let SQL reproduce vault and play count behavior faithfully. The change is introduced beside the existing snapshot so playback, playlists, favorites, folders, history and theming keep working unchanged.

## Requirements

**User stories**:
- As a listener with a large music library, I want Songs to show the first results immediately and load more as I scroll so that startup and browsing stay fast.
- As a viewer with a large video library, I want Videos All to page smoothly without vault or hidden files appearing so that browsing stays private and responsive.
- As a user who sorts or filters, I want the same order and filter results I have today so that paging introduces no surprises.

**Acceptance criteria** (the contract, each criterion is IDed and independently checkable):
- **AC-1**: On cold and warm startup, Music Songs and Videos All render their first 100 items from SQLite before a MediaStore scan completes, and navigation is never blocked by scanning.
- **AC-2**: Visible ordering matches the current `sortMedia` contract for every `MediaSortField`, including `favoritesFirst`, null placement and the final id tie break, with `localeCompare` text behavior preserved.
- **AC-3**: Vault and hidden tracks never appear in public paged lists, enforced by both a SQL `vaultFolderKey` predicate and a JavaScript `publicTracksFrom` double filter; opaque `content://` URIs remain visible as they are today.
- **AC-4**: Scrolling loads up to 2,000 rows in 100 row pages; inserting or deleting tracks during a scan never duplicates or skips rows in already loaded pages.
- **AC-5**: SQL handles `mediaType`, `hidden`, `vaultFolderKey`, `favoritesOnly`, duration, size and date added bounds; JavaScript handles `completed`, `formats`, `resolutions` and `folderIds` on fetched windows with overscan so a page fills when matching rows exist.
- **AC-6**: `publishPatch`, `publishRemoved` and `publishDerived` invalidate the paged cache and refetch page one while preserving scroll offset; responses from superseded requests are ignored.
- **AC-7**: A failed paged query fails closed to the existing error and retry UI and never exposes vault rows; empty state appears only after the initial database query confirms zero indexed files.
- **AC-8**: Playback queue and select all operate on loaded pages, and existing playback, playlists, favorites, folders, history and theming behavior is unchanged.
- **AC-9**: A physical Android benchmark at 100, 1,000, 5,000 and 10,000 plus files records bounded memory, first paint before discovery completes, and paged query timings in the perf ring.

## Decision

**Chosen option**: Option 3: SQL key pairs, exact JavaScript sort, ID based row fetch.

Music Songs and Videos All read from SQLite in 100 row pages. Once per query generation, SQLite supplies the filtered `(id, sortKey)` pairs using prepared statements; JavaScript applies the exact current sort comparator to build one ordered ID snapshot, then each page fetches full rows by ID. Search and complex filters run on that sorted snapshot. Two additive columns, `tracks.vaultFolderKey` and `playbackState.playCount`, make SQL vault exclusion and play count sorting faithful. The existing `publicTracks` snapshot stays in place for all other surfaces during the strangler migration. (basis: `AGENTS.md` Tracer Bullet approach, exact `sortMedia` contract, vault path rules in `src/lib/vault/vault-paths.ts`, SDK 58 `expo-sqlite` documented API)

**Migration strategy**: strangler. Build the paged path alongside the current snapshot, migrate the two largest lists first, and retire the full subscription for those surfaces only after physical Android benchmarks pass.

## Feature design

**Data model sketch**:
- `tracks` (existing, additive columns): `id TEXT PRIMARY KEY` (provider asset ID), `mediaType`, `hidden`, `title`, `filename`, `artist`, `album`, `albumArtist`, `genre`, `durationMs`, `size`, `uri`, `artworkUri`, `favorite`, `addedAt`, `dateModified`, `width`, `height`, `metadataStatus`, `localUri`, `folderPath`, plus new nullable `vaultFolderKey TEXT` derived from `uri` via `folderKeyFromUri(uri)` in discovery. Opaque URIs yield `NULL`.
- `playbackState` (existing, additive column): `trackId TEXT PRIMARY KEY` referencing `tracks.id`, `positionMs`, `lastPlayedAt`, plus new `playCount INTEGER NOT NULL DEFAULT 0` incremented inside `recordPlayback` through `enqueueDbTask`.
- New in memory types only, not persisted: `PagedMediaQuery` (`mediaType`, `sort`, `filter`, `search`, `vaultKeys`, `context?: MediaListContext`, `limit`, `offset`), `SortKeyRow` (`id`, raw sort columns, plus filter columns), `MediaPage` (`items: MediaItem[]`, `nextOffset`, `hasMore`, `total`). `Track` satisfies `MediaItem`; `queryTracksByIds` normalizes SQLite booleans and returns `MediaItem[]` explicitly.
- Composite indexes on `tracks`: `(mediaType, hidden, vaultFolderKey, <sortKey>, id)` for `addedAt`, `dateModified`, `durationMs`, `size`, `favorite`, `title`, `artist`, `album`, plus `(mediaType, hidden, vaultFolderKey, width * height, id)` for resolution. Existing indexes are retained. Add an index on `playbackState(playCount DESC)`.
- No new tables and no foreign key constraints added.

**Sort key derivation** (`sortKeyFor(field, row)`): SQL returns raw column values, never precomputed collation keys, and JavaScript derives the exact `sortMedia` key. `title`: `normalize(row.title || fileName(row.uri))` with `localeCompare`; `artist`: `normalize(row.artist || row.albumArtist)`; `album`: `normalize(row.album)`; `duration`: `row.durationMs`; `dateAdded`: `row.addedAt`; `dateModified`: `row.dateModified ?? row.addedAt`; `lastPlayedAt`: `context.lastPlayedAt?.[row.id] ?? 0`; `playCount`: `context.playCounts?.[row.id] ?? row.playCount ?? 0`; `size`: `row.size`; `resolution`: `row.width && row.height ? row.width * row.height : undefined` sorted last; `favoritesFirst`: `favorite DESC`, then normalized title asc, then `id`. Every field ends with `id.localeCompare` as the stable tie break, matching `sortMedia` exactly.

**State transitions**:
`notReady` (while `getDb()` opens, distinct from `error`) → `loadingKeys` → `ready` → `loadingMore` → `ready` (or `error` → `retry`); `publishPatch` / `publishRemoved` / `publishDerived` or a sort relevant tag update → `invalidated` → `loadingKeys`. Every new query generation increments a token, builds one ordered key snapshot, and ignores responses from older generations. On refetch, loaded rows whose IDs vanished are dropped; if the visible range becomes empty, offset resets to 0 and the list scrolls to top, otherwise offset is preserved by re-locating surviving IDs in the new snapshot.

**API surface**:
| Surface | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `src/features/media-lists/services/paged-media-query.service.ts` | `querySortKeyRows` | `PagedMediaQuery` including `context`, prepared statement per sort field | `SortKeyRow[]` plus `vaultFolders.folderKey` from SQLite | local SQLite only | SQLite read error propagated |
| same | `queryTracksByIds` | ids chunked at 500, below SQLite default `SQLITE_MAX_VARIABLE_NUMBER = 999` | `MediaItem[]` with boolean normalization | local SQLite only | SQLite read error propagated |
| same | `queryPagedMedia` | `PagedMediaQuery`, `offset` | `MediaPage` with `total = snapshot.length`, `nextOffset = offset + limit`, `hasMore = nextOffset < min(total, 2000)` | local SQLite only | SQLite read error propagated |
| same | `sortKeyFor` | `MediaSortField`, `SortKeyRow`, `MediaListContext` | exact `sortMedia` key | local | none |
| `src/features/media-lists/hooks/usePagedMedia.ts` | hook | `PagedMediaQuery` | `items`, `total`, `hasMore`, `isLoadingPage`, `status` (`notReady` / `ready` / `error`), `loadMore`, `refresh` | local SQLite only | fail closed error state |
| `src/lib/db/store.ts` | `flushPlaybackCacheToDb` | MMKV playback cache | writes newer `playbackState` rows, newer timestamp wins | internal | SQLite write error propagated |
| `src/lib/media-engine/publish.ts` | `subscribeInvalidation` | listener callback | unsubscribe function | internal | none |

**Value sourcing** (every value each acceptance criterion needs, named to its source):
| Action | Value produced or displayed | Source |
|---|---|---|
| Build ordered ID snapshot | raw sort columns and key derivation | `tracks` columns (`title`, `filename`, `artist`, `album`, `durationMs`, `addedAt`, `dateModified`, `size`, `favorite`, `width * height`) or `playbackState.lastPlayedAt` / `playbackState.playCount` joined by `trackId`; `sortKeyFor` in this spec derives the exact key |
| Exact visible order | comparator result | `MediaListContext` passed into `sortMedia` and `sortValue` in `src/features/media-lists/services/media-query.service.ts`, using `String.prototype.localeCompare` and final `id` tie break |
| Public list membership | excluded hidden rows | `tracks.hidden = 0` in SQL |
| Public list membership | excluded vault rows on cold start | `SELECT folderKey FROM vaultFolders` in the first key query, independent of `useDbStore.load()`, then `tracks.vaultFolderKey` predicate in SQL and `publicTracksFrom` in JavaScript on each page |
| Opaque URI visibility | rows kept public | `vaultFolderKey IS NULL` derived from `folderKeyFromUri` returning `null`, same as current `publicTracksFrom` |
| `lastPlayedAt` sort freshness | up to date timestamps | `flushPlaybackCacheToDb` from `src/lib/db/store.ts` called before `lastPlayedAt` key query, reading MMKV playback cache and writing newer `playbackState` rows with newer timestamp wins |
| `playCount` sort | play count | `playbackState.playCount`, incremented by one on every `recordPlayback` call inside `enqueueDbTask`, `DEFAULT 0`, no backfill |
| `completed` filter on sorted snapshot | completion flag | `playbackPositions` live getter from `useLibraryQueryContext` over `useDbStore` and MMKV cache, compared to `durationMs` with `COMPLETION_TOLERANCE_SECONDS = 30` |
| `formats` and `resolutions` filters | format and resolution label | `item.mimeType`, URI extension, `item.width * item.height` via `resolutionLabel` |
| `folderIds` filter | folder membership | `folderTracks` from `useDbStore`, built by `buildMediaContext` |
| Search term | debounced query applied to sorted snapshot | `useMediaQuery` 250 ms debounce passed to `matchesNormalizedQuery` over the already sorted snapshot, preserving order and offset meaning |
| Page stability | slice of sorted filtered snapshot | `offset` index, `nextOffset = offset + limit`, full rows fetched by `WHERE id IN (...)` in chunks of 500 |
| `total` and cap | real matching count and visible cap | `total = filtered snapshot length`; `hasMore = offset + limit < min(total, 2000)` |
| Empty state and not ready | indexed file count and DB readiness | initial `useDbStore.load()` `isLoaded` and `error`, first key query count, and `notReady` while `getDb()` opens |
| Queue and select all | target tracks | loaded pages only, passed to existing `useMediaSelection` and `setQueue` |

**Key invariants**:
- All SQLite reads and writes go through `enqueueDbTask` (`src/lib/db/queue.ts`), with prepared statements finalized in `try-finally`.
- `vaultFolderKey` is computed only through `folderKeyFromUri`; no second path matching implementation.
- `tracks` upsert preserves `vaultFolderKey` from the provider URI, and `playbackState` writes never lose a newer `lastPlayedAt` from the MMKV cache.
- One `(id, sortKey)` snapshot is built per query generation; `loadMore` only slices the sorted filtered snapshot and fetches its 100 IDs, never rebuilding keys per page turn.
- Complex filters use an overscan factor of 3 on fetched ID windows, stopping after `MAX_PAGED_ROWS = 2000` fetched rows or one snapshot pass so a filter with zero matches returns an empty page without scanning the whole library.
- Sort relevant updates to already loaded rows (tags, favorite, `playCount`) invalidate the generation; `playCount` changes made mid page take effect on the next invalidation or refresh.
- `useDbStore.load()`, `patchTracks()`, `patchRemovedTracks()` and `refreshDerivedViews()` remain the source of truth for all other surfaces until a later spec migrates them.

**Security model**:
- Public paged queries always apply `hidden = 0` and the vault key predicate, with `vaultKeys` read directly from `vaultFolders` in SQLite on cold start before `useDbStore.load()` completes; JavaScript `publicTracksFrom` runs again on every returned page during the migration period.
- On any query error, `usePagedMedia` fails closed with the existing error and retry UI and exposes no rows from that query.
- Vault unlock checks for `getVaultTracks` and `getEligibleFolders` remain unchanged; paged reads never read vault content.

**Configuration required**: none. No new environment variables, credentials or feature flags are needed; the strangler cutover is per screen.

**Critical test scenarios**:
- Happy path: 10,000 mixed audio and video files on a physical Android device, cold startup shows first 100 Songs before discovery completes and scrolling appends pages with no duplicates, verifies **AC-1**, **AC-4**, **AC-9**.
- Sort parity: same library sorted by every `MediaSortField` including `favoritesFirst`, accented titles and equal keys produces identical order to `sortMedia` over `publicTracks`, verifies **AC-2**.
- Vault and hidden: files under a vault folder, a nested vault subfolder, a hidden track and an opaque `content://` URI; only public files appear, verifies **AC-3**.
- Concurrency: a scan inserts and prunes tracks while a list is scrolled and a publish signal arrives; no duplicate or skipped rows and scroll offset is preserved, verifies **AC-4**, **AC-6**.
- Failure case: SQLite query throws mid scroll; list fails closed to error and retry with no vault exposure, verifies **AC-7**.
- Playback and user data: play, favorite, add to playlist, change folder, set hidden and toggle theme while on a paged list; all existing behavior holds, verifies **AC-8**.

## Build plan

Ordered by Tracer Bullet: stand up one thin vertical thread through schema, service, hook and a single screen first, then thicken to the second screen and harden with benchmarks.

1. Record the Step 1 physical Android baseline in `docs/reviews/` before editing code, satisfies **AC-9**.
2. Add `vaultFolderKey TEXT` and `playCount INTEGER NOT NULL DEFAULT 0` with `ALTER TABLE` guards in `getDb()`, backfill `vaultFolderKey` from `uri` in one `enqueueDbTask` pass, backfill `playCount` to 0, and create the composite indexes, satisfies **AC-2**, **AC-3**, **AC-9**.
- [x] 3. Maintain `vaultFolderKey` in `metadataToTrack` and `UPSERT_CONFLICT`, increment `playCount` in `recordPlayback`, and add `flushPlaybackCacheToDb` used before a `lastPlayedAt` key query, satisfies **AC-2**, **AC-3**, **AC-6**.
- [x] 4. Build `paged-media-query.service.ts` with `sortKeyFor`, prepared statements per sort field, `querySortKeyRows` reading `vaultFolders.folderKey` directly, `queryTracksByIds` chunked at 500, one exact `sortMedia` key snapshot per generation, post sort search and complex filter application with capped overscan, `publicTracksFrom` double filter and `MediaPage` output, satisfies **AC-2**, **AC-3**, **AC-4**, **AC-5**.
- [x] 5. Add `subscribeInvalidation` to `publish.ts` and emit from `publishPatch`, `publishRemoved` and `publishDerived`; build `usePagedMedia` with generation token, `notReady` state, 100 row offset slices, 2,000 row cap, vanished ID drop and scroll offset preservation, satisfies **AC-1**, **AC-4**, **AC-6**, **AC-7**.
- [x] 6. Wire `TrackBrowser` on Music Songs to `usePagedMedia`, add FlashList `onEndReached`, footer loading and retry row, and scope queue and select all to loaded pages, satisfies **AC-1**, **AC-4**, **AC-7**, **AC-8**.
- [x] 7. Wire `VideoBrowser` on Videos All to the same hook, keeping the Continue Watching rail and video tile recycling intact, satisfies **AC-1**, **AC-4**, **AC-8**.
8. Add perf marks for key query, row fetch and page publish, expose them in the debug overlay, and run the 100, 1,000, 5,000 and 10,000 plus file matrix on a physical Android device, satisfies **AC-9**.

## Consequences

**Positive**:
- Music Songs and Videos All hold at most 2,000 full `Track` rows plus lightweight sort key pairs instead of the entire library.
- Exact sort, vault privacy and hidden exclusion are preserved during and after the migration.
- Play count sorting gains a real SQLite source, and `lastPlayedAt` ordering is flushed before use.

**Negative / tradeoffs**:
- Two new columns, composite indexes and a backfill pass add write and storage overhead to discovery.
- Exact `localeCompare` parity costs one ID and key snapshot per query generation plus one ID based row fetch per page, instead of a single SQL keyset query.
- Queue and select all are scoped to loaded pages, so selecting all on a 10,000 file library selects at most 2,000 rows until a later design extends it.
- Complex filters require capped overscan, so a filtered page may read up to 2,000 key rows before returning empty.

**Neutral**:
- `publicTracks` stays loaded at startup for all other screens during this slice, so total startup memory does not drop until later surfaces migrate.
- Full text search is unchanged and remains a separate decision.

## Follow-up

- [ ] Record the Step 1 physical Android baseline before starting build task 2.
- [ ] Confirm the live SQLite schema and `vaultFolderKey` backfill on a device, completing build task 2.
- [ ] Design vault safe FTS5 search in a separate spec once paged reads are proven on device.
- [ ] Migrate folder, playlist, album, artist, smart list, hidden and search surfaces onto paged reads in a later slice, then retire the full `publicTracks` snapshot.
- [ ] Decide how play count should backfill from historical playback once a playback event source exists; this migration starts all counts at zero.

## Migration plan

**Strategy**: strangler, no user visible cutover until device benchmarks pass.

**Phases**:
1. Add nullable `vaultFolderKey` and `playCount` with defaults and `ALTER TABLE` guards, backfill `vaultFolderKey` from `uri`, create composite indexes, and start writing both columns from discovery and `recordPlayback`. Existing reads continue unchanged.
2. Add the paged service and hook, and run them on Music Songs and Videos All while `useDbStore.load()` still populates the full snapshot for every other screen.
3. Compare paged output against `sortMedia(publicTracks, ...)` in development on real libraries, run the device benchmark matrix, then stop subscribing those two screens to the full `publicTracks` array.
4. Keep the columns and indexes; they are needed by the paged path and harmless if a screen reverts to the snapshot.

**Rollback**: revert the screen subscriptions in phase 3 to `useDbStore((s) => s.publicTracks)` and disable `subscribeInvalidation`; additive columns and indexes remain in SQLite with no data loss.

**Risks**: a missed `vaultFolderKey` backfill could hide a file whose URI yields a folder key, mitigated by the JavaScript `publicTracksFrom` double filter; an unflushed MMKV playback position could misorder `lastPlayedAt`, mitigated by `flushPlaybackCacheToDb`; SQLite prepared statements must be finalized in `try-finally` or they leak native handles.

## Rationale

Reasoning, options considered and references: see [rationale.md](rationale.md).
