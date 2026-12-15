import { useMemo } from 'react';

import { buildMediaContext } from '../adapters';
import { useDbStore } from '@/lib/db/store';

/** Media-list context backed by the canonical SQLite playback/folder state. */
export function useLibraryMediaContext() {
  const playbackPositions = useDbStore((s) => s.playbackPositions);
  const lastPlayedAt = useDbStore((s) => s.lastPlayedAt);
  const folderTracks = useDbStore((s) => s.folderTracks);

  return useMemo(
    () => buildMediaContext({ playbackPositions, lastPlayedAt, folderTracks }),
    [folderTracks, lastPlayedAt, playbackPositions],
  );
}

/**
 * Context for list queries (filter, sort, search). It depends only on the
 * folder links, and reads playback state live when the engine asks for it.
 * Saving playback progress every few seconds therefore does not change this
 * context and does not re-run every list query.
 */
export function useLibraryQueryContext() {
  const folderTracks = useDbStore((s) => s.folderTracks);

  return useMemo(() => {
    const base = buildMediaContext({ folderTracks });
    return {
      ...base,
      get playbackPositions() {
        return useDbStore.getState().playbackPositions;
      },
      get lastPlayedAt() {
        return useDbStore.getState().lastPlayedAt;
      },
    };
  }, [folderTracks]);
}
