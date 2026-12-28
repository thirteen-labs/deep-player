# Verify: paged SQLite library reads · spec 0004 · updated 2026-12-28

_Steps derived from spec 0004 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual
- [ ] Cold startup with 10,000 mixed audio and video files → Music Songs and Videos All render their first 100 items before discovery completes and navigation stays responsive → AC-1
- [ ] Scroll to the end repeatedly → 100 item pages append up to 2,000 rows with no duplicates or skips → AC-4
- [ ] Sort by every `MediaSortField` including `favoritesFirst`, accented titles and equal keys → identical order to `sortMedia` over `publicTracks` → AC-2
- [ ] Set a vault folder, a nested vault subfolder, a hidden track and an opaque `content://` URI → only public rows appear, including on cold start before `load()` completes → AC-3
- [ ] Filter favorites, duration, size, date added, completed, formats, resolutions and folder ids, then search a term with zero matches → correct results with bounded work → AC-5
- [ ] Add and prune tracks in a scan while scrolled, then delete rows currently on screen → no duplicates, scroll offset preserved, empty visible range resets to top → AC-4, AC-6
- [ ] Force a SQLite query failure and then test with an empty DB → fail closed error and retry with no vault exposure, empty state only after the initial query confirms zero indexed files → AC-7
- [ ] Play, favorite, add to playlist, change folder, hide a track and toggle theme from a paged list → existing playback, playlist, favorite, folder, history and theme behavior holds → AC-8
- [ ] Raw sort columns (title, filename, artist, album, duration, addedAt, dateModified, size, favorite, width * height, lastPlayedAt, playCount) → varying any column changes order exactly as `sortKeyFor` specifies → AC-2
- [ ] `MediaListContext` live playback positions → changing `lastPlayedAt` and `playCounts` changes order for those sort fields → AC-2
- [ ] `tracks.hidden = 0` → hiding a track removes it from paged lists → AC-3
- [ ] `SELECT folderKey FROM vaultFolders` plus `vaultFolderKey` SQL predicate plus `publicTracksFrom` double filter → adding or removing a vault folder immediately changes public paged rows → AC-3
- [ ] `vaultFolderKey IS NULL` for opaque URIs → `content://` rows remain visible with a vault active → AC-3
- [ ] `flushPlaybackCacheToDb` → an MMKV only newer playback timestamp orders correctly under `lastPlayedAt` sort → AC-2
- [ ] `recordPlayback` increments `playbackState.playCount` → playing a track twice and sorting by play count reflects the increments → AC-2
- [ ] `completed`, `formats`, `resolutions` and `folderIds` filter sources → each filter includes only matching rows → AC-5
- [ ] Search applied to the sorted snapshot → typing a term preserves current sort order → AC-5
- [ ] `offset` and `nextOffset` → successive pages never repeat or skip ids → AC-4
- [ ] `total` and 2,000 cap → `total` reflects the matching count and `hasMore` becomes false at the cap → AC-4
- [ ] `isLoaded`, `error` and `notReady` → loading, empty and error states gate on initial DB query and DB readiness → AC-7
- [ ] Loaded pages scope queue and select all → selecting all and playing from a paged list queues only loaded pages → AC-8

## Commands
- [ ] `npm run lint && npm run typecheck` → pass → AC-1 to AC-9
- [ ] `npm run android` on a physical device with `advanced.debugOverlay`, run the 100, 1,000, 5,000 and 10,000 plus file matrix, then export `exportPerfRecords()` → bounded memory, first paint before discovery, `media:keys` and `media:rows` timings recorded, and live SQLite schema with `vaultFolderKey` and `playCount` confirmed → AC-9, AC-3

## Acceptance-criteria coverage
- AC-1 covered by cold startup step and commands
- AC-2 covered by sort parity, raw columns, context, flushPlaybackCacheToDb and playCount steps
- AC-3 covered by vault and hidden, cold start vault, hidden predicate, SQLite vault keys, opaque URI and live schema steps
- AC-4 covered by scroll, scan concurrency, offset and total steps
- AC-5 covered by filter, zero match search and complex filter source steps
- AC-6 covered by scan concurrency and invalidation steps
- AC-7 covered by failure, empty state and readiness gating steps
- AC-8 covered by user data and queue scope steps
- AC-9 covered by physical Android benchmark command
