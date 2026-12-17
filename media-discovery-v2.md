# Media Discovery v2 — Plan

## Goal

Make Deep Player open and show the existing library almost instantly, discover new media without making users wait, and handle very large collections (50,000+ records) without degrading scrolling or playback.

Core principle: the UI never scans the device to display the library. It reads an existing index. Background discovery updates that index.

## Target sections

Music, Videos, Folders, Albums, Artists, Playlists.

## Architecture

```
Native Android Media Provider (MediaStore: Audio, Video, Metadata)
        |
Incremental Discovery Engine (pagination, delta scan, change detection, filtering)
        |
SQLite (persistent media index)
        |
MMKV (fast cache and scan state)
        |
Zustand Library Store (reactive, normalized, lightweight)
        |
Deep Player UI (Music, Videos, Folders, Albums, Artists, Playlists)
```

## Scanning stages

Separate discovery from enrichment. Do not do all work per file.

1. Discovery — retrieve basic MediaStore records: ID, URI, name, MIME type, duration, size, modification date.
2. Indexing — bulk upsert records into SQLite in batched transactions.
3. Enrichment — extract missing metadata and artwork with controlled concurrency.
4. Presentation — render immediately from the local database.
5. Synchronization — detect changes and reconcile the database without rebuilding the whole library.

## Storage: SQLite as source of truth

Normalized media records.

```sql
CREATE TABLE IF NOT EXISTS media (
    id TEXT PRIMARY KEY,
    uri TEXT NOT NULL,
    filename TEXT,
    title TEXT,
    artist TEXT,
    album TEXT,
    duration INTEGER DEFAULT 0,
    size INTEGER DEFAULT 0,
    mime_type TEXT,
    media_type TEXT NOT NULL,
    date_added INTEGER,
    date_modified INTEGER,
    folder_path TEXT,
    thumbnail_uri TEXT,
    metadata_status INTEGER DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_media_type ON media(media_type);
CREATE INDEX IF NOT EXISTS idx_media_artist ON media(artist);
CREATE INDEX IF NOT EXISTS idx_media_album ON media(album);
CREATE INDEX IF NOT EXISTS idx_media_modified ON media(date_modified);
```

Rules:
- Batched transactions, never one write per file.
- Reconcile against MediaStore IDs, not filesystem paths or URIs.
- Handle deleted or inaccessible content.

## Concurrency (starting values, tune per device)

| Operation | Initial concurrency |
|-----------|---------------------|
| Metadata extraction | 3-4 |
| Thumbnail generation | 2 |
| Database writes | 1 batched writer |
| UI updates | Batched |

## Native discovery

- Use MediaStore as primary source for music and video discovery.
- Avoid recursive filesystem traversal of `/storage/emulated/0`.
- Use expo-media-library first; only build a custom Kotlin Expo Module if profiling shows it is a bottleneck.
- Do not introduce native code before measuring.

## Features the engine must provide

- First-launch full scan with progress reporting.
- Subsequent incremental scans.
- Detect newly added media.
- Detect deleted media.
- Detect renamed or modified files.
- Resume interrupted scans.
- Avoid duplicate records.
- Separate audio and video discovery.
- Exclude hidden directories and unwanted media.
- Support Android granular media permissions.
- Handle revoked permissions and inaccessible files.
- Cache thumbnails and artwork.
- Support 50,000+ records.
- Never block the main JS thread with heavy processing.
- Prevent concurrent full scans.
- Scan diagnostics and performance metrics.
- Use Android MediaStore change notifications where available, then reconcile against SQLite. Do not rely only on timestamps.

## Do not

- Store thousands of media objects in MMKV.
- Run a complete filesystem scan every app open.
- Call getAssetInfoAsync for every asset during initial discovery.
- Update Zustand separately for every discovered file.
- Generate every thumbnail before displaying the library.
- Load the entire library into memory.
- Run multiple independent scanning services at once.

## Packages

Install first:
```
npx expo install expo-background-task expo-task-manager
```

Keep: expo-media-library, expo-sqlite, expo-file-system (update), expo-image, react-native-mmkv, @shopify/flash-list.
Add: expo-background-task, expo-task-manager.

Optional advanced upgrades (only if needed): custom Kotlin MediaStore Expo Module, SQLite FTS5, SQLite WAL mode, native thumbnail pipeline, Android ContentObserver.

Run `npx expo install --fix` and `npx expo-doctor`, then `npm run typecheck` and `npm run lint`.

Do not replace SQLite, MMKV, FlashList, or state management. Do not add a generic filesystem scanner.

## Performance targets (benchmark, not guarantees)

| Metric | Target |
|--------|--------|
| Cached library display | Under 300 ms |
| Initial scan | Minimize; benchmark per device |
| Incremental scan | Under 2 s for small changes |
| UI responsiveness | No scan-induced freezes |
| Database queries | Indexed and paginated |
| Memory usage | Bounded, independent of library size |

## Tracer bullet milestones

1. Cached display: app opens and shows library from SQLite in under 300 ms, no scan.
2. Discovery stage: basic MediaStore records fetched and bulk-upserted.
3. Incremental sync: detect added/deleted/modified and reconcile.
4. Enrichment: metadata and artwork with bounded concurrency.
5. Pagination: cursor-based queries for large lists.
6. Background sync via expo-background-task / expo-task-manager.
7. Diagnostics and performance metrics.

Close each gap end to end: storage, native bridge, screen, verification.