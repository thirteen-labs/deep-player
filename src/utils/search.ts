import { matchesNormalizedQuery } from '@/features/media-lists/services/media-query.service';
import type { SmartList } from '@/features/media-lists/types';
import type { AlbumRow, Folder, Playlist, Track } from '@/lib/db/schema';

/** Keeps search results quick to render on large libraries. */
export const SEARCH_RESULT_LIMIT = 20;

export type LibrarySearchInput = {
  tracks: Track[];
  artists: string[];
  albums: AlbumRow[];
  playlists: Playlist[];
  folders: Folder[];
  smartLists?: SmartList[];
};

export type LibrarySearchResults = {
  songs: Track[];
  videos: Track[];
  artists: string[];
  albums: AlbumRow[];
  playlists: Playlist[];
  folders: Folder[];
  smartLists: SmartList[];
};

const EMPTY_RESULTS: LibrarySearchResults = {
  songs: [],
  videos: [],
  artists: [],
  albums: [],
  playlists: [],
  folders: [],
  smartLists: [],
};

// Normalized names are cached by entity identity (albums, playlists, folders,
// smart lists) and by string (artists), so each keystroke does not trim and
// lower-case the same names again. Library entries are replaced, not mutated.
const normalizedByEntity = new WeakMap<object, string[]>();
const normalizedByString = new Map<string, string>();

function normalize(value: string | null | undefined): string {
  const text = value ?? '';
  let cached = normalizedByString.get(text);
  if (cached === undefined) {
    cached = text.toLocaleLowerCase();
    normalizedByString.set(text, cached);
  }
  return cached;
}

function normalizedFields(entity: object, values: (string | null | undefined)[]): string[] {
  let cached = normalizedByEntity.get(entity);
  if (!cached) {
    cached = values.map(normalize);
    normalizedByEntity.set(entity, cached);
  }
  return cached;
}

/** Case-insensitive substring match against already-normalized fields. */
function matchesNormalized(fields: string[], query: string): boolean {
  return fields.some((value) => value.includes(query));
}

/**
 * Universal search over every local library collection. Each group is capped
 * so the results page stays responsive even for very large libraries.
 */
export function searchLibrary(query: string, library: LibrarySearchInput): LibrarySearchResults {
  const normalized = query.trim().toLocaleLowerCase();
  if (!normalized) return EMPTY_RESULTS;

  // One pass over the full track array fills both groups; each result group is
  // capped independently so a huge library never materializes more rows than
  // the screen can show.
  const songs: Track[] = [];
  const videos: Track[] = [];
  for (const track of library.tracks) {
    if (!matchesNormalizedQuery(track, normalized)) continue;
    if (track.mediaType === 'music') {
      if (songs.length < SEARCH_RESULT_LIMIT) songs.push(track);
    } else if (videos.length < SEARCH_RESULT_LIMIT) {
      videos.push(track);
    }
  }

  return {
    songs,
    videos,
    artists: library.artists
      .filter((artist) => normalize(artist).includes(normalized))
      .slice(0, SEARCH_RESULT_LIMIT),
    albums: library.albums
      .filter((album) =>
        matchesNormalized(normalizedFields(album, [album.title, album.artist]), normalized),
      )
      .slice(0, SEARCH_RESULT_LIMIT),
    playlists: library.playlists
      .filter((playlist) =>
        matchesNormalized(normalizedFields(playlist, [playlist.name]), normalized),
      )
      .slice(0, SEARCH_RESULT_LIMIT),
    folders: library.folders
      .filter((folder) => matchesNormalized(normalizedFields(folder, [folder.name]), normalized))
      .slice(0, SEARCH_RESULT_LIMIT),
    smartLists: (library.smartLists ?? [])
      .filter((list) =>
        matchesNormalized(normalizedFields(list, [list.name, list.description]), normalized),
      )
      .slice(0, SEARCH_RESULT_LIMIT),
  };
}

/** True when at least one collection has results. */
export function hasSearchResults(results: LibrarySearchResults): boolean {
  return Object.values(results).some((group) => group.length > 0);
}
