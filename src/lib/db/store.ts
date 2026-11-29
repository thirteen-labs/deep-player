import { create } from 'zustand';

import {
  AlbumRow,
  Folder,
  FolderMediaType,
  FolderKind,
  FolderTrackRow,
  Playlist,
  PlaylistTrackRow,
  PlaybackPosition,
  Track,
  getDb,
} from '@/lib/db/schema';
import { enqueueDbTask } from '@/lib/db/queue';
import { syncSeriesFolders } from '@/lib/library/series';
import {
  clearPlaybackCache,
  readPlaybackCache,
  removeCachedPositions,
  setCachedPosition,
  touchCachedPosition,
  writePlaybackCache,
  type PlaybackCache,
} from '@/lib/storage/playback-cache';

export type {
  AlbumRow,
  Folder,
  FolderMediaType,
  FolderKind,
  FolderTrackRow,
  Playlist,
  PlaylistTrackRow,
  PlaybackPosition,
  Track,
};

type PlaybackStateRow = PlaybackPosition & { lastPlayedAt: number };

let loadInFlight: Promise<void> | null = null;

/** Resume state is mirrored in MMKV so the player can start before SQLite loads. */
const initialPlaybackCache = readPlaybackCache();

/** Default folders seeded on first run. */
const SEED_FOLDERS: Folder[] = [
  { id: 'folder:all', name: 'All Music', kind: 'folder', smartlistType: null, mediaType: 'music', createdAt: 0 },
  { id: 'folder:favorites', name: 'Favorites', kind: 'smartlist', smartlistType: 'favorites', mediaType: 'music', createdAt: 0 },
  { id: 'folder:recent', name: 'Recently Added', kind: 'smartlist', smartlistType: 'recently_added', mediaType: 'music', createdAt: 0 },
  {
    id: 'folder:recent-video',
    name: 'Recently Added (Video)',
    kind: 'smartlist',
    smartlistType: 'recently_added',
    mediaType: 'video',
    createdAt: 0,
  },
];

async function fetchRecentlyPlayed(db: Awaited<ReturnType<typeof getDb>>) {
  return db.getAllAsync<Track>(
    `SELECT t.* FROM tracks t JOIN playbackState p ON p.trackId = t.id
     WHERE p.lastPlayedAt > 0 AND t.hidden = 0 ORDER BY p.lastPlayedAt DESC LIMIT 20`,
  );
}

/** Rebuild the artist/album indexes from the current track list. */
function deriveLibraryIndexes(tracks: Track[]) {
  const artists = [...new Set(tracks.map((t) => t.artist || t.albumArtist).filter(Boolean))].sort();

  const albumsByKey = new Map<string, AlbumRow>();
  for (const track of tracks) {
    if (!track.album) continue;
    const artist = track.artist || track.albumArtist;
    const key = `${artist}|${track.album}`;
    if (!albumsByKey.has(key)) {
      albumsByKey.set(key, { title: track.album, artist });
    }
  }
  const albums = [...albumsByKey.values()].sort((a, b) =>
    (a.artist + a.title).localeCompare(b.artist + b.title),
  );

  return { artists, albums };
}

type DbStore = {
  folders: Folder[];
  folderTracks: FolderTrackRow[];
  tracks: Track[];
  /** Distinct artist names across the library, sorted. */
  artists: string[];
  /** Distinct (artist, album) pairs with tracks, sorted. */
  albums: AlbumRow[];
  playlists: Playlist[];
  /** Rows of the playlistTracks table (links playlists to tracks). */
  playlistTracks: PlaylistTrackRow[];
  /** Tracks with a recent playbackState, newest first. */
  recentlyPlayed: Track[];
  /** Hidden / blacklisted tracks, excluded from `tracks`. */
  hiddenTracks: Track[];
  /** Playback position per track, in seconds. */
  playbackPositions: Record<string, number>;
  /** Last playback timestamp per track, in milliseconds. */
  lastPlayedAt: Record<string, number>;
  isLoaded: boolean;
  error: string | null;
  load: () => Promise<void>;
  upsertTracks: (tracks: Track[]) => Promise<void>;
  toggleFavorite: (trackId: string) => Promise<void>;
  /** Persists a position expressed in seconds. */
  setPlaybackPosition: (trackId: string, positionSeconds: number) => Promise<void>;
  createPlaylist: (name: string) => Promise<string>;
  renamePlaylist: (id: string, name: string) => Promise<void>;
  deletePlaylist: (id: string) => Promise<void>;
  addToPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  removeFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  getPlaylistTracks: (playlistId: string) => Track[];
  getArtistTracks: (name: string) => Track[];
  getAlbumTracks: (artist: string, title: string) => Track[];
  setTrackArtworkUri: (trackId: string, uri: string) => Promise<void>;
  setTrackLocalUri: (trackId: string, uri: string) => Promise<void>;
  recordPlayback: (trackId: string) => Promise<void>;
  /** Removes every playback timestamp and saved position (privacy clear-on-exit). */
  clearPlaybackHistory: () => Promise<void>;
  updateTrack: (trackId: string, patch: Partial<Pick<Track, 'title' | 'artist' | 'album' | 'albumArtist' | 'genre' | 'artworkUri'>>) => Promise<void>;
  deleteTrack: (trackId: string) => Promise<void>;
  deleteTracks: (trackIds: string[]) => Promise<void>;
  /** Hides (blacklists) or unhides a track without deleting it. */
  setTrackHidden: (trackId: string, hidden: boolean) => Promise<void>;
};

export const useDbStore = create<DbStore>((set, get) => ({
  folders: [],
  folderTracks: [],
  tracks: [],
  artists: [],
  albums: [],
  playlists: [],
  playlistTracks: [],
  recentlyPlayed: [],
  hiddenTracks: [],
  playbackPositions: Object.fromEntries(
    Object.entries(initialPlaybackCache).map(([id, entry]) => [id, entry.positionMs / 1000] as const),
  ),
  lastPlayedAt: Object.fromEntries(
    Object.entries(initialPlaybackCache).map(([id, entry]) => [id, entry.lastPlayedAt] as const),
  ),
  isLoaded: false,
  error: null,

  load: () => {
    // Several tabs and the resume button can request a load before the first
    // one finishes. Share the in-flight work instead of queueing duplicate
    // full-library reads every time a tab mounts.
    if (loadInFlight) return loadInFlight;

    const task = enqueueDbTask(async () => {
      try {
        const db = await getDb();

        // Seed the default folders the first time the library is used.
        const existing = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM folders');
        if (!existing || existing.count === 0) {
          for (const folder of SEED_FOLDERS) {
            await db.runAsync(
              'INSERT OR IGNORE INTO folders (id, name, kind, smartlistType, mediaType, createdAt) VALUES (?, ?, ?, ?, ?, ?)',
              folder.id,
              folder.name,
              folder.kind,
              folder.smartlistType,
              folder.mediaType,
              folder.createdAt
            );
          }
        }

        const tracks = await db.getAllAsync<Track>('SELECT * FROM tracks WHERE hidden = 0 ORDER BY addedAt DESC');
        const hiddenTracks = await db.getAllAsync<Track>('SELECT * FROM tracks WHERE hidden = 1 ORDER BY addedAt DESC');
        // Generated series folders are derived from the library, so refresh them first.
        await syncSeriesFolders(db, tracks);

        const [folders, folderTracks, positions, playlists, playlistTracks, recentlyPlayed] = await Promise.all([
          db.getAllAsync<Folder>('SELECT * FROM folders ORDER BY name'),
          db.getAllAsync<FolderTrackRow>('SELECT * FROM folderTracks ORDER BY folderId, position'),
          db.getAllAsync<PlaybackStateRow>('SELECT trackId, positionMs, lastPlayedAt FROM playbackState'),
          db.getAllAsync<Playlist>('SELECT * FROM playlists ORDER BY name'),
          db.getAllAsync<PlaylistTrackRow>('SELECT * FROM playlistTracks'),
          fetchRecentlyPlayed(db),
        ]);

        // Derived artist and album indexes (used by the Artists and Albums screens).
        const { artists, albums } = deriveLibraryIndexes(tracks);

        // SQLite is the durable source, but a newer MMKV write may not have
        // reached it yet (progress is throttled), so keep the newer timestamp.
        const fromDb: PlaybackCache = Object.fromEntries(
          positions.map((p) => [p.trackId, { positionMs: p.positionMs, lastPlayedAt: p.lastPlayedAt }] as const),
        );
        const merged: PlaybackCache = { ...fromDb };
        for (const [trackId, entry] of Object.entries(readPlaybackCache())) {
          if (!merged[trackId] || entry.lastPlayedAt > merged[trackId].lastPlayedAt) {
            merged[trackId] = entry;
          }
        }
        writePlaybackCache(merged);

        set({
          folders,
          folderTracks,
          tracks,
          hiddenTracks,
          artists,
          albums,
          playlists,
          playlistTracks,
          recentlyPlayed,
          playbackPositions: Object.fromEntries(
            Object.entries(merged).map(([id, entry]) => [id, entry.positionMs / 1000] as const),
          ),
          lastPlayedAt: Object.fromEntries(
            Object.entries(merged).map(([id, entry]) => [id, entry.lastPlayedAt] as const),
          ),
          isLoaded: true,
          error: null,
        });
      } catch (error) {
        // Finish loading even on failure so screens can show an actionable
        // error/retry state instead of spinning forever.
        set({ isLoaded: true, error: String(error) });
      }
    });

    loadInFlight = task.finally(() => {
      loadInFlight = null;
    });
    return loadInFlight;
  },

  upsertTracks: async (tracks) => {
    if (tracks.length === 0) return;
    const db = await getDb();
    for (const track of tracks) {
      await db.runAsync(
        `INSERT INTO tracks (id, title, artist, album, albumArtist, genre, durationMs, size, mimeType, uri, artworkUri, favorite, mediaType, addedAt, localUri, hidden)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title,
           artist = excluded.artist,
           album = excluded.album,
           albumArtist = excluded.albumArtist,
           genre = excluded.genre,
           durationMs = excluded.durationMs,
           size = CASE WHEN excluded.size > 0 THEN excluded.size ELSE tracks.size END,
           mimeType = excluded.mimeType,
           uri = excluded.uri,
           artworkUri = COALESCE(excluded.artworkUri, tracks.artworkUri),
           favorite = excluded.favorite,
           mediaType = excluded.mediaType,
           addedAt = excluded.addedAt,
           localUri = COALESCE(excluded.localUri, tracks.localUri)`,
        track.id,
        track.title,
        track.artist,
        track.album,
        track.albumArtist,
        track.genre,
        track.durationMs,
        track.size,
        track.mimeType,
        track.uri,
        track.artworkUri,
        track.favorite ? 1 : 0,
        track.mediaType,
        track.addedAt,
        track.localUri,
        track.hidden ? 1 : 0
      );
    }
  },

  toggleFavorite: async (trackId) => {
    const db = await getDb();
    const row = await db.getFirstAsync<{ favorite: number }>('SELECT favorite FROM tracks WHERE id = ?', trackId);
    if (!row) return;
    const favorite = !row.favorite;
    await db.runAsync('UPDATE tracks SET favorite = ? WHERE id = ?', favorite ? 1 : 0, trackId);
    const apply = (list: Track[]) => list.map((t) => (t.id === trackId ? { ...t, favorite } : t));
    set((state) => ({
      tracks: apply(state.tracks),
      hiddenTracks: apply(state.hiddenTracks),
      recentlyPlayed: apply(state.recentlyPlayed),
    }));
  },

  setPlaybackPosition: async (trackId, positionSeconds) => {
    const seconds = Number.isFinite(positionSeconds) ? Math.max(0, positionSeconds) : 0;
    const now = Date.now();
    const positionMs = Math.round(seconds * 1000);
    const db = await getDb();
    await db.runAsync(
      `INSERT INTO playbackState (trackId, positionMs, lastPlayedAt)
       VALUES (?, ?, ?)
       ON CONFLICT(trackId) DO UPDATE SET
         positionMs = excluded.positionMs,
         lastPlayedAt = excluded.lastPlayedAt`,
      trackId,
      positionMs,
      now
    );
    setCachedPosition(trackId, positionMs, now);
    set((state) => ({
      playbackPositions: { ...state.playbackPositions, [trackId]: seconds },
      lastPlayedAt: { ...state.lastPlayedAt, [trackId]: now },
    }));
  },

  createPlaylist: async (name) => {
    const db = await getDb();
    const id = `playlist-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    await db.runAsync('INSERT INTO playlists (id, name, createdAt) VALUES (?, ?, ?)', id, name, Date.now());
    const { playlists } = get();
    set({ playlists: [...playlists, { id, name, color: null, createdAt: Date.now() }] });
    return id;
  },

  renamePlaylist: async (id, name) => {
    const db = await getDb();
    await db.runAsync('UPDATE playlists SET name = ? WHERE id = ?', name, id);
    const { playlists } = get();
    set({ playlists: playlists.map((p) => (p.id === id ? { ...p, name } : p)) });
  },

  deletePlaylist: async (id) => {
    const db = await getDb();
    await db.runAsync('DELETE FROM playlists WHERE id = ?', id);
    await db.runAsync('DELETE FROM playlistTracks WHERE playlistId = ?', id);
    const { playlists, playlistTracks } = get();
    set({
      playlists: playlists.filter((p) => p.id !== id),
      playlistTracks: playlistTracks.filter((r) => r.playlistId !== id),
    });
  },

  addToPlaylist: async (playlistId, trackId) => {
    const db = await getDb();
    const existing = await db.getFirstAsync(
      'SELECT 1 AS ok FROM playlistTracks WHERE playlistId = ? AND trackId = ?',
      playlistId,
      trackId
    );
    if (existing) return;
    const last = await db.getFirstAsync<{ max: number }>(
      'SELECT COALESCE(MAX(position), -1) + 1 AS max FROM playlistTracks WHERE playlistId = ?',
      playlistId
    );
    const position = last?.max ?? 0;
    await db.runAsync(
      'INSERT INTO playlistTracks (playlistId, trackId, position) VALUES (?, ?, ?)',
      playlistId,
      trackId,
      position
    );
    set((state) => ({ playlistTracks: [...state.playlistTracks, { playlistId, trackId, position }] }));
  },

  removeFromPlaylist: async (playlistId, trackId) => {
    const db = await getDb();
    await db.runAsync('DELETE FROM playlistTracks WHERE playlistId = ? AND trackId = ?', playlistId, trackId);
    set((state) => ({
      playlistTracks: state.playlistTracks.filter((r) => !(r.playlistId === playlistId && r.trackId === trackId)),
    }));
  },

  getPlaylistTracks: (playlistId) => {
    const state = get();
    const rows = state.playlistTracks.filter((r) => r.playlistId === playlistId).sort((a, b) => a.position - b.position);
    const trackById = new Map(state.tracks.map((t) => [t.id, t]));
    return rows.map((r) => trackById.get(r.trackId)).filter((t): t is Track => t !== undefined);
  },

  getArtistTracks: (name) => {
    return get().tracks.filter((t) => t.artist === name || t.albumArtist === name);
  },

  getAlbumTracks: (artist, title) => {
    return get().tracks.filter((t) => t.album === title && (t.artist || t.albumArtist) === artist);
  },

  setTrackArtworkUri: async (trackId, uri) => {
    const db = await getDb();
    await db.runAsync('UPDATE tracks SET artworkUri = ? WHERE id = ?', uri, trackId);
    const apply = (list: Track[]) => list.map((t) => (t.id === trackId ? { ...t, artworkUri: uri } : t));
    set((state) => ({
      tracks: apply(state.tracks),
      hiddenTracks: apply(state.hiddenTracks),
      recentlyPlayed: apply(state.recentlyPlayed),
    }));
  },

  setTrackLocalUri: async (trackId, uri) => {
    const db = await getDb();
    await db.runAsync('UPDATE tracks SET localUri = ? WHERE id = ?', uri, trackId);
    const apply = (list: Track[]) => list.map((t) => (t.id === trackId ? { ...t, localUri: uri } : t));
    set((state) => ({
      tracks: apply(state.tracks),
      hiddenTracks: apply(state.hiddenTracks),
      recentlyPlayed: apply(state.recentlyPlayed),
    }));
  },

  recordPlayback: async (trackId) => {
    const now = Date.now();
    const db = await getDb();
    await db.runAsync(
      `INSERT INTO playbackState (trackId, positionMs, lastPlayedAt) VALUES (?, 0, ?)
       ON CONFLICT(trackId) DO UPDATE SET lastPlayedAt = excluded.lastPlayedAt`,
      trackId,
      now
    );
    const recentlyPlayed = await fetchRecentlyPlayed(db);
    touchCachedPosition(trackId, now);
    set((state) => ({
      recentlyPlayed,
      lastPlayedAt: { ...state.lastPlayedAt, [trackId]: now },
    }));
  },

  clearPlaybackHistory: async () => {
    const db = await getDb();
    await db.runAsync('DELETE FROM playbackState');
    clearPlaybackCache();
    set({ recentlyPlayed: [], playbackPositions: {}, lastPlayedAt: {} });
  },

  updateTrack: async (trackId, patch) => {
    const db = await getDb();
    const current =
      get().tracks.find((t) => t.id === trackId) ?? get().hiddenTracks.find((t) => t.id === trackId);
    if (!current) return;
    const next: Track = { ...current, ...patch };
    await db.runAsync(
      `UPDATE tracks SET title = ?, artist = ?, album = ?, albumArtist = ?, genre = ?, artworkUri = ? WHERE id = ?`,
      next.title,
      next.artist,
      next.album,
      next.albumArtist,
      next.genre,
      next.artworkUri,
      trackId
    );
    set((state) => {
      const tracks = state.tracks.map((t) => (t.id === trackId ? next : t));
      return {
        tracks,
        hiddenTracks: state.hiddenTracks.map((t) => (t.id === trackId ? next : t)),
        recentlyPlayed: state.recentlyPlayed.map((t) => (t.id === trackId ? next : t)),
        ...deriveLibraryIndexes(tracks),
      };
    });
  },

  setTrackHidden: async (trackId, hidden) => {
    const db = await getDb();
    await db.runAsync('UPDATE tracks SET hidden = ? WHERE id = ?', hidden ? 1 : 0, trackId);
    set((state) => {
      const track = state.tracks.find((t) => t.id === trackId) ?? state.hiddenTracks.find((t) => t.id === trackId);
      const withoutTrack = state.tracks.filter((t) => t.id !== trackId);
      const hiddenWithoutTrack = state.hiddenTracks.filter((t) => t.id !== trackId);
      const updated = track ? { ...track, hidden } : null;
      const tracks = updated && !hidden ? [...withoutTrack, updated] : withoutTrack;
      tracks.sort((a, b) => b.addedAt - a.addedAt);
      const hiddenTracks = updated && hidden ? [...hiddenWithoutTrack, updated] : hiddenWithoutTrack;
      hiddenTracks.sort((a, b) => b.addedAt - a.addedAt);
      return {
        tracks,
        hiddenTracks,
        ...deriveLibraryIndexes(tracks),
        recentlyPlayed: hidden ? state.recentlyPlayed.filter((t) => t.id !== trackId) : state.recentlyPlayed,
      };
    });
  },

  deleteTrack: async (trackId) => {
    await get().deleteTracks([trackId]);
  },

  deleteTracks: async (trackIds) => {
    if (trackIds.length === 0) return;
    const db = await getDb();
    const ids = new Set(trackIds);
    for (const id of trackIds) {
      await db.runAsync('DELETE FROM tracks WHERE id = ?', id);
      await db.runAsync('DELETE FROM playlistTracks WHERE trackId = ?', id);
      await db.runAsync('DELETE FROM folderTracks WHERE trackId = ?', id);
      await db.runAsync('DELETE FROM playbackState WHERE trackId = ?', id);
    }
    removeCachedPositions(trackIds);
    set((state) => {
      const tracks = state.tracks.filter((t) => !ids.has(t.id));
      return {
        tracks,
        hiddenTracks: state.hiddenTracks.filter((t) => !ids.has(t.id)),
        ...deriveLibraryIndexes(tracks),
        playlistTracks: state.playlistTracks.filter((r) => !ids.has(r.trackId)),
        folderTracks: state.folderTracks.filter((r) => !ids.has(r.trackId)),
        recentlyPlayed: state.recentlyPlayed.filter((t) => !ids.has(t.id)),
        playbackPositions: Object.fromEntries(
          Object.entries(state.playbackPositions).filter(([id]) => !ids.has(id))
        ),
        lastPlayedAt: Object.fromEntries(Object.entries(state.lastPlayedAt).filter(([id]) => !ids.has(id))),
      };
    });
  },
}));
