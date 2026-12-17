import { enqueueDbTask } from '@/lib/db/queue';
import { getDb } from '@/lib/db/schema';
import type { FolderMediaType, Track } from '@/lib/db/schema';
import { removeCachedPositions } from '@/lib/storage/playback-cache';
import type { ExistingTrackRow } from './discovery';

const UPSERT_COLUMNS =
  'id, title, artist, album, albumArtist, genre, durationMs, width, height, size, mimeType, uri, artworkUri, favorite, mediaType, addedAt, localUri, dateModified, folderPath, metadataStatus';

const UPSERT_CONFLICT = `
  ON CONFLICT(id) DO UPDATE SET
    title = excluded.title,
    artist = excluded.artist,
    album = excluded.album,
    albumArtist = excluded.albumArtist,
    genre = excluded.genre,
    durationMs = excluded.durationMs,
    width = CASE WHEN excluded.width > 0 THEN excluded.width ELSE tracks.width END,
    height = CASE WHEN excluded.height > 0 THEN excluded.height ELSE tracks.height END,
    size = CASE WHEN excluded.size > 0 THEN excluded.size ELSE tracks.size END,
    mimeType = excluded.mimeType,
    uri = excluded.uri,
    artworkUri = COALESCE(excluded.artworkUri, tracks.artworkUri),
    favorite = excluded.favorite,
    mediaType = excluded.mediaType,
    addedAt = CASE WHEN tracks.addedAt > 0 THEN tracks.addedAt ELSE excluded.addedAt END,
    localUri = COALESCE(excluded.localUri, tracks.localUri),
    dateModified = excluded.dateModified,
    folderPath = COALESCE(excluded.folderPath, tracks.folderPath),
    metadataStatus = CASE WHEN excluded.metadataStatus > tracks.metadataStatus THEN excluded.metadataStatus ELSE tracks.metadataStatus END`;

const UPSERT_ROW_PLACEHOLDER = '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';
const UPSERT_CHUNK_ROWS = 250;

export { UPSERT_CHUNK_ROWS };

function trackParams(track: Track): (string | number | null)[] {
  return [
    track.id,
    track.title,
    track.artist,
    track.album,
    track.albumArtist,
    track.genre,
    track.durationMs,
    track.width ?? 0,
    track.height ?? 0,
    track.size,
    track.mimeType,
    track.uri,
    track.artworkUri,
    track.favorite ? 1 : 0,
    track.mediaType,
    track.addedAt,
    track.localUri,
    track.dateModified ?? 0,
    track.folderPath ?? null,
    track.metadataStatus ?? 0,
  ];
}

/**
 * Writes tracks in multi-row INSERT statements inside one transaction. One
 * native call per chunk replaces one awaited round trip per row, which used
 * to dominate save time on large libraries.
 */
export async function upsertTracks(tracks: Track[]): Promise<void> {
  if (tracks.length === 0) return;

  await enqueueDbTask(async () => {
    const db = await getDb();
    await db.withTransactionAsync(async () => {
      for (let offset = 0; offset < tracks.length; offset += UPSERT_CHUNK_ROWS) {
        const chunk = tracks.slice(offset, offset + UPSERT_CHUNK_ROWS);
        const placeholders = chunk.map(() => UPSERT_ROW_PLACEHOLDER).join(', ');
        const params = chunk.flatMap(trackParams);
        await db.runAsync(
          `INSERT INTO tracks (${UPSERT_COLUMNS}) VALUES ${placeholders}${UPSERT_CONFLICT}`,
          ...params,
        );
      }
    });
  });
}

/**
 * Deletes rows for files the media store no longer returns. Playlist, folder
 * and resume links go with them inside one transaction, so a deleted file
 * cannot leave dangling rows behind.
 */
export async function pruneMissingTracks(trackIds: string[]): Promise<void> {
  if (trackIds.length === 0) return;

  await enqueueDbTask(async () => {
    const db = await getDb();
    await db.withTransactionAsync(async () => {
      for (let offset = 0; offset < trackIds.length; offset += UPSERT_CHUNK_ROWS) {
        const chunk = trackIds.slice(offset, offset + UPSERT_CHUNK_ROWS);
        const marks = chunk.map(() => '?').join(', ');
        await db.runAsync(`DELETE FROM playlistTracks WHERE trackId IN (${marks})`, ...chunk);
        await db.runAsync(`DELETE FROM folderTracks WHERE trackId IN (${marks})`, ...chunk);
        await db.runAsync(`DELETE FROM playbackState WHERE trackId IN (${marks})`, ...chunk);
        await db.runAsync(`DELETE FROM tracks WHERE id IN (${marks})`, ...chunk);
      }
    });
  });

  removeCachedPositions(trackIds);
  console.info(`Pruned ${trackIds.length} media row(s) that no longer exist`);
}

/** Loads the stored row for every track of one media type, keyed by asset id. */
export async function loadExistingIndex(mediaType: FolderMediaType): Promise<Map<string, ExistingTrackRow>> {
  return enqueueDbTask(async () => {
    const db = await getDb();
    const rows = await db.getAllAsync<ExistingTrackRow>(
      `SELECT id, uri, size, durationMs, title, artist, album, albumArtist, genre, mimeType, artworkUri, favorite, hidden, addedAt, dateModified, folderPath, metadataStatus
       FROM tracks WHERE mediaType = ?`,
      mediaType,
    );
    return new Map(rows.map((row) => [row.id, row]));
  });
}
