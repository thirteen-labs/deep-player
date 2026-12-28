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
  VaultFolderRow,
  getDb,
} from '@/lib/db/schema';
import { enqueueDbTask } from '@/lib/db/queue';
import { emitInvalidation } from '@/lib/db/invalidation';
import { isVaultUnlocked, requireVaultUnlocked } from '@/lib/vault/vault-access';
import {
  existingFolderKeys,
  listEligibleFolders,
  publicTracksFrom,
  staleVaultKeys,
  vaultTracksFrom,
  type EligibleVaultFolder,
} from '@/lib/vault/vault-paths';
import { syncSeriesFolders } from '@/lib/library/series';
import {
  clearPlaybackCache,
  MAX_CACHED_POSITIONS,
  readPlaybackCache,
  removeCachedPositions,
  setCachedPosition,
  touchCachedPosition,
  writePlaybackCache,
  type PlaybackCache,
} from '@/lib/storage/playback-cache';
import { perfMark, perfMeasure, perfSampleMemory } from '@/lib/perf';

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
  VaultFolderRow,
};

type PlaybackStateRow = PlaybackPosition & { lastPlayedAt: number };

/**
 * Caps the in-memory position mirrors the same way the MMKV cache is capped:
 * once more than MAX_CACHED_POSITIONS entries are live, the least recently
 * played ones leave zustand. SQLite keeps the full history (fix-list C4).
 */
function capPositionMirrors(
  positions: Record<string, number>,
  lastPlayedAt: Record<string, number>,
): { playbackPositions: Record<string, number>; lastPlayedAt: Record<string, number> } {
  const ids = Object.keys(lastPlayedAt);
  if (ids.length <= MAX_CACHED_POSITIONS) return { playbackPositions: positions, lastPlayedAt };
  const keep = new Set(
    ids.sort((a, b) => (lastPlayedAt[b] ?? 0) - (lastPlayedAt[a] ?? 0)).slice(0, MAX_CACHED_POSITIONS),
  );
  return {
    playbackPositions: Object.fromEntries(Object.entries(positions).filter(([id]) => keep.has(id))),
    lastPlayedAt: Object.fromEntries(Object.entries(lastPlayedAt).filter(([id]) => keep.has(id))),
  };
}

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
  const rows = await db.getAllAsync<Track & { favorite: number; hidden: number }>(
    `SELECT t.* FROM tracks t JOIN playbackState p ON p.trackId = t.id
     WHERE p.lastPlayedAt > 0 AND t.hidden = 0 ORDER BY p.lastPlayedAt DESC LIMIT 20`,
  );
  return rows.map(toTrack);
}

/**
 * SQLite has no boolean type: `favorite` and `hidden` come back as 0/1.
 * Convert them here so components never receive a number where they need a
 * boolean (accessibilityState rejects 0/1 on Android).
 */
function normalizeTrackBooleans(track: Track): Track {
  return {
    ...track,
    favorite: Boolean(track.favorite),
    hidden: Boolean(track.hidden),
  };
}

function toTrack(row: Track & { favorite: number; hidden: number }): Track {
  return normalizeTrackBooleans(row as unknown as Track);
}

/** Builds the public (ordinary browsing) view from the full library and vault rows. */
function buildPublicSnapshot(tracks: Track[], vaultFolders: VaultFolderRow[], recentlyPlayed: Track[] = []) {
  const publicTracks = publicTracksFrom(
    tracks,
    vaultFolders.map((row) => row.folderKey),
  );
  const publicIds = new Set(publicTracks.map((track) => track.id));
  return {
    publicTracks,
    recentlyPlayed: recentlyPlayed.filter((track) => publicIds.has(track.id)),
    ...deriveLibraryIndexes(publicTracks),
  };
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
  /** Ordinary browsing view: `tracks` minus anything under a vault folder. Empty until first load. */
  publicTracks: Track[];
  /** Vault folder rows ordered by addedAt ascending. Read by vault screens behind the lock. */
  vaultFolders: VaultFolderRow[];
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
  /** Incrementally refreshes only the given track ids from SQLite (scan publish). */
  patchTracks: (trackIds: string[]) => Promise<void>;
  /** Incrementally removes pruned track ids from the in-memory views. */
  patchRemovedTracks: (trackIds: string[]) => Promise<void>;
  /** Refreshes vault pruning, generated series folders and relation rows after a scan. */
  refreshDerivedViews: () => Promise<void>;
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
  loadVaultFolders: () => Promise<void>;
  addVaultFolder: (folderKey: string) => Promise<void>;
  removeVaultFolder: (folderKey: string) => Promise<void>;
  getEligibleFolders: () => EligibleVaultFolder[];
  getVaultTracks: (folderKey?: string) => Track[];
};

export const useDbStore = create<DbStore>((set, get) => ({
  folders: [],
  folderTracks: [],
  tracks: [],
  publicTracks: [],
  vaultFolders: [],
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

    const loadMark = 'library:load:start';
    perfMark(loadMark);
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

        const rawTracks = await db.getAllAsync<Track>('SELECT * FROM tracks WHERE hidden = 0 ORDER BY addedAt DESC');
        const rawHiddenTracks = await db.getAllAsync<Track>('SELECT * FROM tracks WHERE hidden = 1 ORDER BY addedAt DESC');
        const tracks = rawTracks.map(normalizeTrackBooleans);
        const hiddenTracks = rawHiddenTracks.map(normalizeTrackBooleans);

        // Vault rows load with the library so the public snapshot is correct
        // before anything renders. Stale entries (no remaining tracks at or
        // below their path, hidden tracks included) are pruned in one queued
        // transaction. This only runs after the reads above succeeded.
        const vaultRows = await db.getAllAsync<VaultFolderRow>(
          'SELECT * FROM vaultFolders ORDER BY addedAt ASC, folderKey ASC',
        );
        // The two track reads above already hold every row (visible + hidden),
        // so vault pruning reuses their URIs instead of scanning the whole
        // table a third time just to collect paths (fix-list C4).
        const allUris = [...tracks, ...hiddenTracks].map((track) => track.uri);
        // An empty library snapshot never prunes: it cannot tell a deleted
        // library apart from a failed scan, and pruning is destructive.
        const stale =
          allUris.length === 0
            ? []
            : staleVaultKeys(
                vaultRows.map((row) => row.folderKey),
                existingFolderKeys(allUris),
              );
        let vaultFolders = vaultRows;
        if (stale.length > 0) {
          await db.withTransactionAsync(async () => {
            for (const key of stale) {
              await db.runAsync('DELETE FROM vaultFolders WHERE folderKey = ?', key);
            }
          });
          vaultFolders = vaultRows.filter((row) => !stale.includes(row.folderKey));
        }
        const publicTracks = publicTracksFrom(
          tracks,
          vaultFolders.map((row) => row.folderKey),
        );

        // Generated series folders are derived from the public library only,
        // so vault titles cannot leak through a generated folder name.
        await syncSeriesFolders(db, publicTracks);

        const [folders, folderTracks, positions, playlists, playlistTracks, recentlyPlayed] = await Promise.all([
          db.getAllAsync<Folder>('SELECT * FROM folders ORDER BY name'),
          db.getAllAsync<FolderTrackRow>('SELECT * FROM folderTracks ORDER BY folderId, position'),
          db.getAllAsync<PlaybackStateRow>('SELECT trackId, positionMs, lastPlayedAt FROM playbackState'),
          db.getAllAsync<Playlist>('SELECT * FROM playlists ORDER BY name'),
          db.getAllAsync<PlaylistTrackRow>('SELECT * FROM playlistTracks'),
          fetchRecentlyPlayed(db),
        ]);

        // Derived artist and album indexes come from the public snapshot.
        const { artists, albums } = deriveLibraryIndexes(publicTracks);
        const publicIds = new Set(publicTracks.map((track) => track.id));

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
        // Cap the hot mirror so a large library does not hold thousands of
        // position entries in memory; SQLite remains the full store.
        const cappedPositions = writePlaybackCache(merged);

        set({
          folders,
          folderTracks,
          tracks,
          publicTracks,
          vaultFolders,
          hiddenTracks,
          artists,
          albums,
          playlists,
          playlistTracks,
          recentlyPlayed: recentlyPlayed.filter((track) => publicIds.has(track.id)),
          playbackPositions: Object.fromEntries(
            Object.entries(cappedPositions).map(([id, entry]) => [id, entry.positionMs / 1000] as const),
          ),
          lastPlayedAt: Object.fromEntries(
            Object.entries(cappedPositions).map(([id, entry]) => [id, entry.lastPlayedAt] as const),
          ),
          isLoaded: true,
          error: null,
        });
        emitInvalidation();
        perfMeasure('library:load', loadMark);
        perfSampleMemory('library:loaded');
      } catch (error) {
        // Finish loading even on failure so screens can show an actionable
        // error/retry state instead of spinning forever. The public snapshot
        // fails closed to empty so a failed load never exposes the vault.
        set({
          isLoaded: true,
          error: String(error),
          publicTracks: [],
          vaultFolders: [],
          artists: [],
          albums: [],
          recentlyPlayed: [],
        });
      }
    });

    loadInFlight = task.finally(() => {
      loadInFlight = null;
    });
    return loadInFlight;
  },

  patchTracks: async (trackIds) => {
    if (trackIds.length === 0) return;
    const ids = [...new Set(trackIds)];
    await enqueueDbTask(async () => {
      const db = await getDb();
      const marks = ids.map(() => '?').join(',');
      const rows = await db.getAllAsync<Track>(`SELECT * FROM tracks WHERE id IN (${marks})`, ...ids);
      const fetched = rows.map(normalizeTrackBooleans);
      set((state) => {
        const byId = new Map(fetched.map((t) => [t.id, t]));
        const updateList = (list: Track[]) => {
          const result = list.map((t) => byId.get(t.id) ?? t);
          const present = new Set(list.map((t) => t.id));
          for (const t of fetched) {
            if (!present.has(t.id)) result.push(t);
          }
          return result;
        };
        const tracks = updateList(state.tracks);
        const hiddenTracks = updateList(state.hiddenTracks);
        const publicTracks = publicTracksFrom(
          tracks,
          state.vaultFolders.map((row) => row.folderKey),
        );
        // Recompute artists/albums only when tag fields changed.
        const tagFields: (keyof Track)[] = ['title', 'artist', 'album', 'albumArtist', 'genre'];
        const existingById = new Map<string, Track>();
        for (const t of state.tracks) existingById.set(t.id, t);
        for (const t of state.hiddenTracks) existingById.set(t.id, t);
        let tagsChanged = false;
        for (const t of fetched) {
          const old = existingById.get(t.id);
          if (!old || tagFields.some((f) => old[f] !== t[f])) {
            tagsChanged = true;
            break;
          }
        }
        const { artists, albums } = tagsChanged
          ? deriveLibraryIndexes(publicTracks)
          : { artists: state.artists, albums: state.albums };
        const recentlyPlayed = state.recentlyPlayed.map((t) => byId.get(t.id) ?? t);
        return { tracks, hiddenTracks, publicTracks, artists, albums, recentlyPlayed };
      });
    });
  },

  patchRemovedTracks: async (trackIds) => {
    if (trackIds.length === 0) return;
    const removed = new Set(trackIds);
    set((state) => {
      const tracks = state.tracks.filter((t) => !removed.has(t.id));
      const hiddenTracks = state.hiddenTracks.filter((t) => !removed.has(t.id));
      const publicTracks = publicTracksFrom(
        tracks,
        state.vaultFolders.map((row) => row.folderKey),
      );
      const playbackPositions = { ...state.playbackPositions };
      const lastPlayedAt = { ...state.lastPlayedAt };
      for (const id of removed) {
        delete playbackPositions[id];
        delete lastPlayedAt[id];
      }
      return {
        tracks,
        hiddenTracks,
        publicTracks,
        recentlyPlayed: state.recentlyPlayed.filter((t) => !removed.has(t.id)),
        playbackPositions,
        lastPlayedAt,
        ...deriveLibraryIndexes(publicTracks),
      };
    });
  },

  refreshDerivedViews: async () => {
    await enqueueDbTask(async () => {
      const db = await getDb();
      const state = get();
      const allUris = [...state.tracks, ...state.hiddenTracks].map((track) => track.uri);
      const vaultRows = await db.getAllAsync<VaultFolderRow>(
        'SELECT * FROM vaultFolders ORDER BY addedAt ASC, folderKey ASC',
      );
      // Never prune vault keys from an empty snapshot: it cannot tell a
      // deleted library apart from a failed load.
      const stale =
        allUris.length === 0
          ? []
          : staleVaultKeys(
              vaultRows.map((row) => row.folderKey),
              existingFolderKeys(allUris),
            );
      let vaultFolders = vaultRows;
      if (stale.length > 0) {
        await db.withTransactionAsync(async () => {
          for (const key of stale) {
            await db.runAsync('DELETE FROM vaultFolders WHERE folderKey = ?', key);
          }
        });
        vaultFolders = vaultRows.filter((row) => !stale.includes(row.folderKey));
      }
      const publicTracks = publicTracksFrom(
        state.tracks,
        vaultFolders.map((row) => row.folderKey),
      );
      await syncSeriesFolders(db, publicTracks);
      const [folders, folderTracks, playlistTracks] = await Promise.all([
        db.getAllAsync<Folder>('SELECT * FROM folders ORDER BY name'),
        db.getAllAsync<FolderTrackRow>('SELECT * FROM folderTracks ORDER BY folderId, position'),
        db.getAllAsync<PlaylistTrackRow>('SELECT * FROM playlistTracks'),
      ]);
      set({
        folders,
        folderTracks,
        playlistTracks,
        vaultFolders,
        publicTracks,
        ...deriveLibraryIndexes(publicTracks),
      });
    });
  },

  toggleFavorite: async (trackId) => {
    // The read and the write share one queued task so a scan cannot land between them.
    const favorite = await enqueueDbTask(async () => {
      const db = await getDb();
      const row = await db.getFirstAsync<{ favorite: number }>(
        'SELECT favorite FROM tracks WHERE id = ?',
        trackId,
      );
      if (!row) return null;
      const next = !row.favorite;
      await db.runAsync('UPDATE tracks SET favorite = ? WHERE id = ?', next ? 1 : 0, trackId);
      return next;
    });
    if (favorite === null) return;
    const apply = (list: Track[]) => list.map((t) => (t.id === trackId ? { ...t, favorite } : t));
    set((state) => ({
      tracks: apply(state.tracks),
      publicTracks: apply(state.publicTracks),
      hiddenTracks: apply(state.hiddenTracks),
      recentlyPlayed: apply(state.recentlyPlayed),
    }));
    emitInvalidation();
  },

  setPlaybackPosition: async (trackId, positionSeconds) => {
    const seconds = Number.isFinite(positionSeconds) ? Math.max(0, positionSeconds) : 0;
    const now = Date.now();
    const positionMs = Math.round(seconds * 1000);
    await enqueueDbTask(async () => {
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
    });
    setCachedPosition(trackId, positionMs, now);
    set((state) =>
      capPositionMirrors(
        { ...state.playbackPositions, [trackId]: seconds },
        { ...state.lastPlayedAt, [trackId]: now },
      ),
    );
  },

  createPlaylist: async (name) => {
    const id = `playlist-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    await enqueueDbTask(async () => {
      const db = await getDb();
      await db.runAsync(
        'INSERT INTO playlists (id, name, createdAt) VALUES (?, ?, ?)',
        id,
        name,
        Date.now()
      );
    });
    const { playlists } = get();
    set({ playlists: [...playlists, { id, name, color: null, createdAt: Date.now() }] });
    return id;
  },

  renamePlaylist: async (id, name) => {
    await enqueueDbTask(async () => {
      const db = await getDb();
      await db.runAsync('UPDATE playlists SET name = ? WHERE id = ?', name, id);
    });
    const { playlists } = get();
    set({ playlists: playlists.map((p) => (p.id === id ? { ...p, name } : p)) });
  },

  deletePlaylist: async (id) => {
    // One transaction keeps the playlist and its track links consistent.
    await enqueueDbTask(async () => {
      const db = await getDb();
      await db.withTransactionAsync(async () => {
        await db.runAsync('DELETE FROM playlists WHERE id = ?', id);
        await db.runAsync('DELETE FROM playlistTracks WHERE playlistId = ?', id);
      });
    });
    const { playlists, playlistTracks } = get();
    set({
      playlists: playlists.filter((p) => p.id !== id),
      playlistTracks: playlistTracks.filter((r) => r.playlistId !== id),
    });
  },

  addToPlaylist: async (playlistId, trackId) => {
    const position = await enqueueDbTask(async () => {
      const db = await getDb();
      const existing = await db.getFirstAsync(
        'SELECT 1 AS ok FROM playlistTracks WHERE playlistId = ? AND trackId = ?',
        playlistId,
        trackId
      );
      if (existing) return null;
      const last = await db.getFirstAsync<{ max: number }>(
        'SELECT COALESCE(MAX(position), -1) + 1 AS max FROM playlistTracks WHERE playlistId = ?',
        playlistId
      );
      const next = last?.max ?? 0;
      await db.runAsync(
        'INSERT INTO playlistTracks (playlistId, trackId, position) VALUES (?, ?, ?)',
        playlistId,
        trackId,
        next
      );
      return next;
    });
    if (position === null) return;
    set((state) => ({ playlistTracks: [...state.playlistTracks, { playlistId, trackId, position }] }));
  },

  removeFromPlaylist: async (playlistId, trackId) => {
    await enqueueDbTask(async () => {
      const db = await getDb();
      await db.runAsync('DELETE FROM playlistTracks WHERE playlistId = ? AND trackId = ?', playlistId, trackId);
    });
    set((state) => ({
      playlistTracks: state.playlistTracks.filter((r) => !(r.playlistId === playlistId && r.trackId === trackId)),
    }));
  },

  getPlaylistTracks: (playlistId) => {
    const state = get();
    const rows = state.playlistTracks.filter((r) => r.playlistId === playlistId).sort((a, b) => a.position - b.position);
    const trackById = new Map(state.publicTracks.map((t) => [t.id, t]));
    return rows.map((r) => trackById.get(r.trackId)).filter((t): t is Track => t !== undefined);
  },

  getArtistTracks: (name) => {
    return get().publicTracks.filter((t) => t.artist === name || t.albumArtist === name);
  },

  getAlbumTracks: (artist, title) => {
    return get().publicTracks.filter((t) => t.album === title && (t.artist || t.albumArtist) === artist);
  },

  setTrackArtworkUri: async (trackId, uri) => {
    await enqueueDbTask(async () => {
      const db = await getDb();
      await db.runAsync('UPDATE tracks SET artworkUri = ? WHERE id = ?', uri, trackId);
    });
    const apply = (list: Track[]) => list.map((t) => (t.id === trackId ? { ...t, artworkUri: uri } : t));
    set((state) => ({
      tracks: apply(state.tracks),
      publicTracks: apply(state.publicTracks),
      hiddenTracks: apply(state.hiddenTracks),
      recentlyPlayed: apply(state.recentlyPlayed),
    }));
    emitInvalidation();
  },

  setTrackLocalUri: async (trackId, uri) => {
    await enqueueDbTask(async () => {
      const db = await getDb();
      await db.runAsync('UPDATE tracks SET localUri = ? WHERE id = ?', uri, trackId);
    });
    const apply = (list: Track[]) => list.map((t) => (t.id === trackId ? { ...t, localUri: uri } : t));
    set((state) => ({
      tracks: apply(state.tracks),
      publicTracks: apply(state.publicTracks),
      hiddenTracks: apply(state.hiddenTracks),
      recentlyPlayed: apply(state.recentlyPlayed),
    }));
    emitInvalidation();
  },

  recordPlayback: async (trackId) => {
    const now = Date.now();
    const recentlyPlayed = await enqueueDbTask(async () => {
      const db = await getDb();
      await db.runAsync(
        `INSERT INTO playbackState (trackId, positionMs, lastPlayedAt, playCount) VALUES (?, 0, ?, 1)
         ON CONFLICT(trackId) DO UPDATE SET
           lastPlayedAt = excluded.lastPlayedAt,
           playCount = playbackState.playCount + 1`,
        trackId,
        now
      );
      return fetchRecentlyPlayed(db);
    });
    touchCachedPosition(trackId, now);
    set((state) => ({
      // Recently played is an ordinary surface, so vault tracks stay out even
      // when playback was started from inside the vault.
      recentlyPlayed: recentlyPlayed.filter((track) =>
        state.publicTracks.some((publicTrack) => publicTrack.id === track.id),
      ),
      lastPlayedAt: { ...state.lastPlayedAt, [trackId]: now },
    }));
    // Keep the hot mirrors bounded between full loads (fix-list C4).
    set((state) => capPositionMirrors(state.playbackPositions, state.lastPlayedAt));
    emitInvalidation();
  },

  clearPlaybackHistory: async () => {
    await enqueueDbTask(async () => {
      const db = await getDb();
      await db.runAsync('DELETE FROM playbackState');
    });
    clearPlaybackCache();
    set({ recentlyPlayed: [], playbackPositions: {}, lastPlayedAt: {} });
    emitInvalidation();
  },

  updateTrack: async (trackId, patch) => {
    const current =
      get().tracks.find((t) => t.id === trackId) ?? get().hiddenTracks.find((t) => t.id === trackId);
    if (!current) return;
    const next: Track = { ...current, ...patch };
    await enqueueDbTask(async () => {
      const db = await getDb();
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
    });
    set((state) => {
      const tracks = state.tracks.map((t) => (t.id === trackId ? next : t));
      return {
        tracks,
        hiddenTracks: state.hiddenTracks.map((t) => (t.id === trackId ? next : t)),
        ...buildPublicSnapshot(
          tracks,
          state.vaultFolders,
          state.recentlyPlayed.map((t) => (t.id === trackId ? next : t)),
        ),
      };
    });
    emitInvalidation();
  },

  setTrackHidden: async (trackId, hidden) => {
    await enqueueDbTask(async () => {
      const db = await getDb();
      await db.runAsync('UPDATE tracks SET hidden = ? WHERE id = ?', hidden ? 1 : 0, trackId);
    });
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
        ...buildPublicSnapshot(
          tracks,
          state.vaultFolders,
          hidden ? state.recentlyPlayed.filter((t) => t.id !== trackId) : state.recentlyPlayed,
        ),
      };
    });
    emitInvalidation();
  },

  deleteTrack: async (trackId) => {
    await get().deleteTracks([trackId]);
  },

  deleteTracks: async (trackIds) => {
    if (trackIds.length === 0) return;
    const ids = new Set(trackIds);
    // One transaction: a kill mid-delete cannot leave orphan playlist or folder links.
    await enqueueDbTask(async () => {
      const db = await getDb();
      await db.withTransactionAsync(async () => {
        for (const id of trackIds) {
          await db.runAsync('DELETE FROM tracks WHERE id = ?', id);
          await db.runAsync('DELETE FROM playlistTracks WHERE trackId = ?', id);
          await db.runAsync('DELETE FROM folderTracks WHERE trackId = ?', id);
          await db.runAsync('DELETE FROM playbackState WHERE trackId = ?', id);
        }
      });
    });
    removeCachedPositions(trackIds);
    set((state) => {
      const tracks = state.tracks.filter((t) => !ids.has(t.id));
      return {
        tracks,
        hiddenTracks: state.hiddenTracks.filter((t) => !ids.has(t.id)),
        ...buildPublicSnapshot(
          tracks,
          state.vaultFolders,
          state.recentlyPlayed.filter((t) => !ids.has(t.id)),
        ),
        playlistTracks: state.playlistTracks.filter((r) => !ids.has(r.trackId)),
        folderTracks: state.folderTracks.filter((r) => !ids.has(r.trackId)),
        playbackPositions: Object.fromEntries(
          Object.entries(state.playbackPositions).filter(([id]) => !ids.has(id))
        ),
        lastPlayedAt: Object.fromEntries(Object.entries(state.lastPlayedAt).filter(([id]) => !ids.has(id))),
      };
    });
    emitInvalidation();
  },

  loadVaultFolders: async () => {
    await enqueueDbTask(async () => {
      const db = await getDb();
      const rows = await db.getAllAsync<VaultFolderRow>(
        'SELECT * FROM vaultFolders ORDER BY addedAt ASC, folderKey ASC',
      );
      const uriRows = await db.getAllAsync<{ uri: string }>('SELECT uri FROM tracks');
      const stale =
        uriRows.length === 0
          ? []
          : staleVaultKeys(
              rows.map((row) => row.folderKey),
              existingFolderKeys(uriRows.map((row) => row.uri)),
            );
      let vaultFolders = rows;
      if (stale.length > 0) {
        await db.withTransactionAsync(async () => {
          for (const key of stale) {
            await db.runAsync('DELETE FROM vaultFolders WHERE folderKey = ?', key);
          }
        });
        vaultFolders = rows.filter((row) => !stale.includes(row.folderKey));
      }
      set((state) => ({
        vaultFolders,
        ...buildPublicSnapshot(state.tracks, vaultFolders, state.recentlyPlayed),
      }));
    });
    emitInvalidation();
  },

  addVaultFolder: async (folderKey) => {
    requireVaultUnlocked();
    const clean = folderKey.trim().replace(/\/+$/, '');
    if (!clean || clean.split('/').some((segment) => !segment)) {
      throw new Error('Invalid vault folder');
    }
    await enqueueDbTask(async () => {
      const db = await getDb();
      await db.runAsync(
        'INSERT OR IGNORE INTO vaultFolders (folderKey, addedAt) VALUES (?, ?)',
        clean,
        Date.now(),
      );
      const vaultFolders = await db.getAllAsync<VaultFolderRow>(
        'SELECT * FROM vaultFolders ORDER BY addedAt ASC, folderKey ASC',
      );
      set((state) => ({
        vaultFolders,
        ...buildPublicSnapshot(state.tracks, vaultFolders, state.recentlyPlayed),
      }));
    });
    emitInvalidation();
  },

  removeVaultFolder: async (folderKey) => {
    requireVaultUnlocked();
    await enqueueDbTask(async () => {
      const db = await getDb();
      await db.runAsync('DELETE FROM vaultFolders WHERE folderKey = ?', folderKey);
      const vaultFolders = await db.getAllAsync<VaultFolderRow>(
        'SELECT * FROM vaultFolders ORDER BY addedAt ASC, folderKey ASC',
      );
      set((state) => ({
        vaultFolders,
        ...buildPublicSnapshot(state.tracks, vaultFolders, state.recentlyPlayed),
      }));
    });
    emitInvalidation();
  },

  getEligibleFolders: () => {
    if (!isVaultUnlocked()) return [];
    const state = get();
    return listEligibleFolders(
      state.tracks,
      state.vaultFolders.map((row) => row.folderKey),
    );
  },

  getVaultTracks: (folderKey) => {
    if (!isVaultUnlocked()) return [];
    const state = get();
    const keys = folderKey
      ? [folderKey]
      : state.vaultFolders.map((row) => row.folderKey);
    return vaultTracksFrom(state.tracks, keys).sort(
      (a, b) =>
        (a.title || a.uri).localeCompare(b.title || b.uri) || a.uri.localeCompare(b.uri),
    );
  },
}));

/**
 * Persists MMKV playback positions that are newer than SQLite before a
 * lastPlayedAt sorted read, so paged ordering never sees stale timestamps.
 */
export async function flushPlaybackCacheToDb(): Promise<void> {
  const entries = Object.entries(readPlaybackCache());
  if (entries.length === 0) return;
  await enqueueDbTask(async () => {
    const db = await getDb();
    await db.withTransactionAsync(async () => {
      for (const [trackId, entry] of entries) {
        const row = await db.getFirstAsync<{ lastPlayedAt: number }>(
          'SELECT lastPlayedAt FROM playbackState WHERE trackId = ?',
          trackId,
        );
        if (row && entry.lastPlayedAt <= row.lastPlayedAt) continue;
        await db.runAsync(
          `INSERT INTO playbackState (trackId, positionMs, lastPlayedAt, playCount)
           VALUES (?, ?, ?, 0)
           ON CONFLICT(trackId) DO UPDATE SET
             positionMs = excluded.positionMs,
             lastPlayedAt = excluded.lastPlayedAt`,
          trackId,
          entry.positionMs,
          entry.lastPlayedAt,
        );
      }
    });
  });
}
