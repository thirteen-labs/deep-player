# Media lists

## Overview

The unified architecture behind the music, video, and smart lists (one set of list screens, filters, sorting, and layout instead of three copies). It owns presentation state only: per list layout, sort, filter, and user defined smart list rules. All media metadata stays in SQLite, read through `src/lib/db/store.ts`.

## Key files

| File | Owns |
|---|---|
| `src/features/media-lists/store/media-list.store.ts` | Persisted UI state: per list layout and sort, filters, smart lists |
| `src/features/media-lists/store/media-list.schema.ts` | Zod validation of the persisted blob, `MEDIA_LIST_SCHEMA_VERSION`, storage key `deep-player-media-lists-v1` |
| `src/features/media-lists/types/` | `media-list.types.ts`, `smart-list.types.ts`, `layout.types.ts`, plus the barrel |
| `src/features/media-lists/services/` | `media-query`, `media-action`, `smart-list`, `thumbnail`, `media-file`, `video-subtitle` services |
| `src/features/media-lists/services/paged-media-query.service.ts` | Paged SQLite read path: sort key snapshot per invalidation epoch, chunks of IDs, capped search and complex filters |
| `src/features/media-lists/adapters/library.adapter.ts` | Builds a detached media context from the SQLite snapshot, so the engine never mutates store state |
| `src/features/media-lists/adapters/track-sort.adapter.ts` | Bridge from the legacy sort store into the new sort config |
| `src/features/media-lists/hooks/` | `useMediaQuery`, `useMediaSort`, `useMediaFilter`, `useMediaLayout`, `useMediaListState`, `useAdaptiveColumns`, `useLegacySortBridge` and friends, exported through the local `index.ts` |
| `src/features/media-lists/hooks/usePagedMedia.ts` | Paged list state: debounced search, invalidation refresh, load more, generation guards |
| `src/features/media-lists/components/` | `media-list-toolbar`, `media-filter-sheet`, `smart-lists-section`, `smart-list-editor-sheet`, `media-selection-bar` |

## Conventions

- Hook files here are camelCase (`useMediaQuery.ts`), while the rest of the repo uses kebab case. Import them through `@/features/media-lists/hooks`, not by deep path.
- The store keeps presentation state only. Anything about the media itself (tracks, folders, positions, favorites) belongs in SQLite through `src/lib/db/store.ts`.
- Persistence reuses the settings storage adapter (`getSettingsStorage` from `@/features/settings/store/settings.persistence`), so it lands in the same MMKV backed envelope.
- Sections are `smart`, `music`, and `video`. Each has its own default layout and sort, and `layoutsByList` / `sortsByList` hold per list overrides on top.
- Sorting and filtering happen in the hooks over the already loaded rows. Reach for `services/media-query.service.ts` when a query needs to go to SQLite.
- Use `usePagedMedia` for flat library lists (Music Songs and Videos All) and keep `media-query.service.ts` for in memory queries and non paged paths.
- Paged SQL ordering must match `sortMedia` exactly, including `favoritesFirst`, null placement, final `id` tie break, and `localeCompare` ordering. Search and complex filters run after sorting on the sorted snapshot.
- Vault rows are excluded in SQL with the `vaultFolderKey` predicate and again in JavaScript with `publicTracksFrom`. Paged reads depend on SQLite `vaultFolders`, not on the library store having loaded.

## Gotchas

- `buildMediaContext` deliberately copies the store snapshot. Never hand the live store to the engine, it would mutate state from under the lists.
- `useLegacySortBridge` and `track-sort.adapter.ts` exist to keep older per list sorting working while the new path takes over. New code should use `useMediaSort`; leave the bridge alone unless you are migrating a caller off it.
- The persisted blob is versioned. Validate through `parsePersistedMediaLists` instead of reading storage directly, so an older or damaged blob falls back to defaults.
- Folder filters exclude virtual folders, and each section only offers media types it can actually display. Keep that behaviour when touching `media-filter-sheet`.
- Thumbnails and file access are platform sensitive: `services/thumbnail.service.ts` and `media-file.service.ts` guard web, so check `Platform.OS === 'web'` before assuming native APIs.
- A page error after rows are loaded keeps rows and shows the footer retry. Only an initial error clears rows and shows the main error state. Paged lists gate loading on `status === 'notReady'`, not on the full library store `isLoading`.

## Related specs

The code reuse standard is in `docs/specs/0001-code-reuse-standard.md`. Store new ones under `docs/specs/` as `NNNN-title.md`.

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
