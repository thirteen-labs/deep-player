import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { folderKeyFromUri } from '@/lib/vault/vault-paths';

export const DB_NAME = 'deep-player.db';

export type FolderKind = 'folder' | 'smartlist';
export type FolderMediaType = 'music' | 'video';

/** A folder or smartlist. `kind: 'folder'` is a user folder; `'smartlist'` is an automatic playlist (e.g. Favorites, Recently Added). */
export type Folder = {
  id: string;
  name: string;
  kind: FolderKind;
  smartlistType: string | null;
  mediaType: FolderMediaType;
  createdAt: number;
};

/** A track known to the library. */
export type Track = {
  id: string;
  title: string;
  artist: string;
  album: string;
  albumArtist: string;
  genre: string;
  durationMs: number;
  /** Pixel dimensions reported by the media store, when available. */
  width?: number;
  height?: number;
  /** File size in bytes, when the media store exposes it. */
  size: number;
  /** Original provider filename, kept separate from the tag-derived title. */
  filename?: string;
  /** Folder key derived from uri via folderKeyFromUri; null for opaque URIs. */
  vaultFolderKey?: string | null;
  mimeType: string | null;
  uri: string;
  artworkUri: string | null;
  /** Local file URI of a cached copy (used when playing offline). */
  localUri: string | null;
  favorite: boolean;
  mediaType: FolderMediaType;
  addedAt: number;
  /** Hidden / blacklisted tracks are kept in the DB but excluded from library lists. */
  hidden: boolean;
  /** Provider modification time in milliseconds (for delta sync). */
  dateModified?: number;
  /** Directory portion of the URI (for folder grouping). */
  folderPath?: string | null;
  /** 0 = pending, 1 = enriched, 2 = unavailable/failed. */
  metadataStatus?: number;
};

export type PlaybackPosition = {
  trackId: string;
  positionMs: number;
};

export type Playlist = {
  id: string;
  name: string;
  color: string | null;
  createdAt: number;
};

export type PlaylistTrackRow = {
  playlistId: string;
  trackId: string;
  position: number;
};

/** Membership row for a folder (used by generated video series folders). */
export type FolderTrackRow = {
  folderId: string;
  trackId: string;
  position: number;
};

/** A vault entry. The key is a normalized folder path from a track URI. */
export type VaultFolderRow = {
  folderKey: string;
  addedAt: number;
};

/** A distinct (artist, album) pair with tracks. */
export type AlbumRow = {
  title: string;
  artist: string;
};

const SCHEMA_SQL = `
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;

  CREATE TABLE IF NOT EXISTS folders (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL DEFAULT '',
    kind TEXT NOT NULL DEFAULT 'folder',
    smartlistType TEXT,
    mediaType TEXT NOT NULL DEFAULT 'music',
    createdAt INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS tracks (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    artist TEXT NOT NULL DEFAULT '',
    album TEXT NOT NULL DEFAULT '',
    albumArtist TEXT NOT NULL DEFAULT '',
    genre TEXT NOT NULL DEFAULT '',
    durationMs REAL NOT NULL DEFAULT 0,
    width INTEGER NOT NULL DEFAULT 0,
    height INTEGER NOT NULL DEFAULT 0,
    size INTEGER NOT NULL DEFAULT 0,
    mimeType TEXT,
    filename TEXT NOT NULL DEFAULT '',
    vaultFolderKey TEXT,
    uri TEXT NOT NULL DEFAULT '',
    artworkUri TEXT,
    favorite INTEGER NOT NULL DEFAULT 0,
    mediaType TEXT NOT NULL DEFAULT 'music',
    addedAt INTEGER NOT NULL DEFAULT 0,
    hidden INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS playbackState (
    trackId TEXT PRIMARY KEY NOT NULL,
    positionMs REAL NOT NULL DEFAULT 0,
    lastPlayedAt INTEGER NOT NULL DEFAULT 0,
    playCount INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS playlists (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL DEFAULT '',
    color TEXT,
    createdAt INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS playlistTracks (
    playlistId TEXT NOT NULL,
    trackId TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (playlistId, trackId)
  );

  CREATE TABLE IF NOT EXISTS folderTracks (
    folderId TEXT NOT NULL,
    trackId TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (folderId, trackId)
  );

  CREATE TABLE IF NOT EXISTS vaultFolders (
    folderKey TEXT PRIMARY KEY NOT NULL,
    addedAt INTEGER NOT NULL DEFAULT 0
  );

  -- Hot read paths: hidden/addedAt sorting, media-type filtering, recent plays,
  -- and the join keys used when deleting tracks from folder/playlist links.
  CREATE INDEX IF NOT EXISTS idx_tracks_hidden_addedAt ON tracks(hidden, addedAt DESC);
  CREATE INDEX IF NOT EXISTS idx_tracks_mediaType ON tracks(mediaType, hidden, addedAt DESC);
  CREATE INDEX IF NOT EXISTS idx_tracks_artist ON tracks(artist);
  CREATE INDEX IF NOT EXISTS idx_tracks_album ON tracks(album, artist);
  CREATE INDEX IF NOT EXISTS idx_playbackState_lastPlayedAt ON playbackState(lastPlayedAt DESC);
  CREATE INDEX IF NOT EXISTS idx_folderTracks_trackId ON folderTracks(trackId);
  CREATE INDEX IF NOT EXISTS idx_playlistTracks_trackId ON playlistTracks(trackId);

  CREATE TABLE IF NOT EXISTS scanMeta (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
`
;

let dbPromise: Promise<SQLiteDatabase> | null = null;

/**
 * Opens the shared database handle, creating and migrating the schema on first use.
 */
export function getDb(): Promise<SQLiteDatabase> {
  dbPromise ??= (async () => {
    const db = await openDatabaseAsync(DB_NAME);
    await db.execAsync(SCHEMA_SQL);
    // Add columns that shipped after the initial schema was created.
    const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(tracks)');
    if (!columns.some((c) => c.name === 'localUri')) {
      await db.execAsync('ALTER TABLE tracks ADD COLUMN localUri TEXT');
    }
    if (!columns.some((c) => c.name === 'size')) {
      await db.execAsync('ALTER TABLE tracks ADD COLUMN size INTEGER NOT NULL DEFAULT 0');
    }
    if (!columns.some((c) => c.name === 'hidden')) {
      await db.execAsync('ALTER TABLE tracks ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0');
    }
    if (!columns.some((c) => c.name === 'width')) {
      await db.execAsync('ALTER TABLE tracks ADD COLUMN width INTEGER NOT NULL DEFAULT 0');
    }
    if (!columns.some((c) => c.name === 'height')) {
      await db.execAsync('ALTER TABLE tracks ADD COLUMN height INTEGER NOT NULL DEFAULT 0');
    }
    if (!columns.some((c) => c.name === 'dateModified')) {
      await db.execAsync('ALTER TABLE tracks ADD COLUMN dateModified INTEGER NOT NULL DEFAULT 0');
    }
    if (!columns.some((c) => c.name === 'folderPath')) {
      await db.execAsync('ALTER TABLE tracks ADD COLUMN folderPath TEXT');
    }
    if (!columns.some((c) => c.name === 'metadataStatus')) {
      await db.execAsync('ALTER TABLE tracks ADD COLUMN metadataStatus INTEGER NOT NULL DEFAULT 0');
    }
    if (!columns.some((c) => c.name === 'filename')) {
      await db.execAsync("ALTER TABLE tracks ADD COLUMN filename TEXT NOT NULL DEFAULT ''");
    }
    // Indexes on columns added above must be created after the columns exist.
    await db.execAsync('CREATE INDEX IF NOT EXISTS idx_tracks_dateModified ON tracks(dateModified DESC)');
    await db.execAsync('CREATE INDEX IF NOT EXISTS idx_tracks_folderPath ON tracks(folderPath)');
    if (!columns.some((c) => c.name === 'vaultFolderKey')) {
      await db.execAsync('ALTER TABLE tracks ADD COLUMN vaultFolderKey TEXT');
    }
    const playbackColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(playbackState)');
    if (!playbackColumns.some((c) => c.name === 'playCount')) {
      await db.execAsync('ALTER TABLE playbackState ADD COLUMN playCount INTEGER NOT NULL DEFAULT 0');
    }
    await db.execAsync('CREATE INDEX IF NOT EXISTS idx_tracks_filename ON tracks(filename)');
    await db.execAsync('CREATE INDEX IF NOT EXISTS idx_tracks_title ON tracks(title)');
    // Composite indexes for paged public reads across every sort field.
    await db.execAsync('CREATE INDEX IF NOT EXISTS idx_tracks_paged_addedAt ON tracks(mediaType, hidden, vaultFolderKey, addedAt DESC, id)');
    await db.execAsync('CREATE INDEX IF NOT EXISTS idx_tracks_paged_dateModified ON tracks(mediaType, hidden, vaultFolderKey, dateModified DESC, id)');
    await db.execAsync('CREATE INDEX IF NOT EXISTS idx_tracks_paged_duration ON tracks(mediaType, hidden, vaultFolderKey, durationMs, id)');
    await db.execAsync('CREATE INDEX IF NOT EXISTS idx_tracks_paged_size ON tracks(mediaType, hidden, vaultFolderKey, size, id)');
    await db.execAsync('CREATE INDEX IF NOT EXISTS idx_tracks_paged_favorite ON tracks(mediaType, hidden, vaultFolderKey, favorite DESC, id)');
    await db.execAsync('CREATE INDEX IF NOT EXISTS idx_tracks_paged_title ON tracks(mediaType, hidden, vaultFolderKey, title, id)');
    await db.execAsync('CREATE INDEX IF NOT EXISTS idx_tracks_paged_artist ON tracks(mediaType, hidden, vaultFolderKey, artist, id)');
    await db.execAsync('CREATE INDEX IF NOT EXISTS idx_tracks_paged_album ON tracks(mediaType, hidden, vaultFolderKey, album, id)');
    await db.execAsync('CREATE INDEX IF NOT EXISTS idx_tracks_paged_resolution ON tracks(mediaType, hidden, vaultFolderKey, (width * height), id)');
    await db.execAsync('CREATE INDEX IF NOT EXISTS idx_playbackState_playCount ON playbackState(playCount DESC)');
    // One-time repair for rows scanned before the duration unit fix.
    // MediaStore durations are milliseconds, but the old scan multiplied by
    // 1,000 again, so damaged rows are 1,000x too large (a 3-minute song sat
    // near 6,238,440,000 stored units on the test device). No real file
    // exceeds 50 hours (180,000,000 ms), so rows above that line must carry
    // the extra factor. The repair runs exactly once, gated by
    // user_version = 3, dividing twice because some rows were already
    // damaged by earlier partial repair passes. Correct rows are never
    // touched, and the version gate stops the repair from running again.
    const versionRow = await db.getFirstAsync<{ user_version: number }>(
      'PRAGMA user_version',
    );
    let currentVersion = versionRow?.user_version ?? 0;
    if (currentVersion < 3) {
      // One transaction: a kill mid-repair cannot leave half the rows fixed
      // with the version already bumped.
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          'UPDATE tracks SET durationMs = durationMs / 1000 WHERE durationMs > 180000000',
        );
        await db.runAsync(
          'UPDATE tracks SET durationMs = durationMs / 1000 WHERE durationMs > 180000000',
        );
        await db.runAsync('PRAGMA user_version = 3');
      });
      currentVersion = 3;
    }
    if (currentVersion < 4) {
      // Backfill metadataStatus: 1 when tags/artwork exist, else 0. Do not
      // force a mass re-extraction on upgrade.
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          `UPDATE tracks SET metadataStatus = 1
           WHERE metadataStatus = 0 AND (artist <> '' OR album <> '' OR genre <> '' OR artworkUri IS NOT NULL)`,
        );
        await db.runAsync('PRAGMA user_version = 4');
      });
      currentVersion = 4;
    }
    if (currentVersion < 5) {
      // Backfill vaultFolderKey through the same helper used by discovery so
      // opaque content:// URIs stay null and publicTracksFrom semantics match.
      await db.withTransactionAsync(async () => {
        const rows = await db.getAllAsync<{ id: string; uri: string; vaultFolderKey: string | null }>(
          'SELECT id, uri, vaultFolderKey FROM tracks',
        );
        for (const row of rows) {
          const key = folderKeyFromUri(row.uri);
          if (key !== row.vaultFolderKey) {
            await db.runAsync('UPDATE tracks SET vaultFolderKey = ? WHERE id = ?', key, row.id);
          }
        }
        await db.runAsync('PRAGMA user_version = 5');
      });
    }
    return db;
  })().catch((error: unknown) => {
    // A failed open (locked file, full disk) must not poison every later call.
    dbPromise = null;
    throw error;
  });
  return dbPromise;
}
