import { router } from 'expo-router';
import { AddIcon } from '@solar-icons/react-native/linear/add';
import { AlbumIcon } from '@solar-icons/react-native/linear/album';
import { PlaylistIcon } from '@solar-icons/react-native/linear/playlist';
import { UserRoundedIcon } from '@solar-icons/react-native/linear/user-rounded';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  AppButton,
  CollectionList,
  EmptyState,
  LoadingState,
  NamePromptModal,
  SectionCard,
} from '@/components/ui';
import type { CollectionItem } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useMediaLayout } from '@/features/media-lists/hooks';
import { useDbStore } from '@/lib/db/store';
import type { Track } from '@/lib/db/schema';

type LibraryRow = CollectionItem;

/**
 * One pass over the library builds the album and artist cover lookups, so a
 * collection row never filters the whole track array.
 */
function buildArtworkMaps(tracks: Track[]) {
  const byAlbum = new Map<string, string>();
  const byArtist = new Map<string, string>();

  for (const track of tracks) {
    const artwork = track.artworkUri;
    if (!artwork) continue;

    if (track.album) {
      const albumKey = `${track.artist || track.albumArtist}|${track.album}`;
      if (!byAlbum.has(albumKey)) byAlbum.set(albumKey, artwork);
    }

    const artist = track.artist || track.albumArtist;
    if (artist && !byArtist.has(artist)) byArtist.set(artist, artwork);
  }

  return { byAlbum, byArtist };
}

type RowListProps = {
  rows: LibraryRow[];
  isLoading?: boolean;
  emptyMessage: string;
  emptyDescription?: string;
  /** Per-list layout chosen with the Music top-bar switch. */
  layout?: 'grid' | 'list';
};

/** Shared list body for album / artist / playlist library sections. */
function LibraryRowList({
  rows,
  isLoading,
  emptyMessage,
  emptyDescription,
  layout,
}: RowListProps) {
  if (isLoading) return <LoadingState message="Loading library…" />;

  if (rows.length === 0) {
    return <EmptyState message={emptyMessage} description={emptyDescription} />;
  }

  return (
    <View style={styles.fill}>
      <CollectionList items={rows} layout={layout} />
    </View>
  );
}

const ALBUM_LIST_KEY = 'music:albums';
const ARTIST_LIST_KEY = 'music:artists';
const PLAYLIST_LIST_KEY = 'music:playlists';

/** Albums section of the Music page. */
export function AlbumList() {
  const albums = useDbStore((s) => s.albums);
  const tracks = useDbStore((s) => s.publicTracks);
  const isLoaded = useDbStore((s) => s.isLoaded);
  const { layout } = useMediaLayout(ALBUM_LIST_KEY, 'music');

  const artwork = useMemo(() => buildArtworkMaps(tracks), [tracks]);

  const rows = useMemo<LibraryRow[]>(
    () =>
      albums.map((album) => {
        const title = album.title || 'Untitled album';
        const artist = album.artist || '';
        return {
          key: `${album.artist || '_'}/${title}`,
          label: title,
          subtitle: album.artist || undefined,
          icon: AlbumIcon,
          artworkUri: artwork.byAlbum.get(`${artist}|${album.title}`) ?? null,
          onPress: () =>
            router.push(
              `/albums/${encodeURIComponent(album.artist || '_')}/${encodeURIComponent(title)}`,
            ),
        };
      }),
    [albums, artwork],
  );

  return (
    <SectionCard
      title="Albums"
      subtitle="Browse by release"
      flush
      style={styles.fill}
      contentStyle={styles.fill}
      padding={Spacing.half}
      gap={Spacing.half}>
      <LibraryRowList
        rows={rows}
        isLoading={!isLoaded}
        emptyMessage="No albums yet"
        emptyDescription="Albums appear here after your library is scanned."
        layout={layout}
      />
    </SectionCard>
  );
}

/** Artists section of the Music page. */
export function ArtistList() {
  const artists = useDbStore((s) => s.artists);
  const tracks = useDbStore((s) => s.publicTracks);
  const isLoaded = useDbStore((s) => s.isLoaded);
  const { layout } = useMediaLayout(ARTIST_LIST_KEY, 'music');

  const artwork = useMemo(() => buildArtworkMaps(tracks), [tracks]);

  const rows = useMemo<LibraryRow[]>(
    () =>
      artists.map((artist) => ({
        key: artist,
        label: artist,
        icon: UserRoundedIcon,
        artworkUri: artwork.byArtist.get(artist) ?? null,
        onPress: () => router.push(`/artists/${encodeURIComponent(artist)}`),
      })),
    [artists, artwork],
  );

  return (
    <SectionCard
      title="Artists"
      subtitle="Browse by performer"
      flush
      style={styles.fill}
      contentStyle={styles.fill}
      padding={Spacing.half}
      gap={Spacing.half}>
      <LibraryRowList
        rows={rows}
        isLoading={!isLoaded}
        emptyMessage="No artists yet"
        emptyDescription="Artists appear here after your library is scanned."
        layout={layout}
      />
    </SectionCard>
  );
}

/** Playlists section of the Music page. */
export function PlaylistList() {
  const playlists = useDbStore((s) => s.playlists);
  const playlistTracks = useDbStore((s) => s.playlistTracks);
  const tracks = useDbStore((s) => s.publicTracks);
  const isLoaded = useDbStore((s) => s.isLoaded);
  const createPlaylist = useDbStore((s) => s.createPlaylist);
  const [isNaming, setIsNaming] = useState(false);
  const { layout } = useMediaLayout(PLAYLIST_LIST_KEY, 'music');

  const trackById = useMemo(() => new Map(tracks.map((track) => [track.id, track])), [tracks]);

  const trackCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of playlistTracks) {
      // Counts follow the public snapshot, so vault tracks stay out of them.
      if (!trackById.has(row.trackId)) continue;
      counts.set(row.playlistId, (counts.get(row.playlistId) ?? 0) + 1);
    }
    return counts;
  }, [playlistTracks, trackById]);

  const artworkByPlaylist = useMemo(() => {
    const found = new Map<string, string>();
    for (const row of playlistTracks) {
      if (found.has(row.playlistId)) continue;
      const artwork = trackById.get(row.trackId)?.artworkUri;
      if (artwork) found.set(row.playlistId, artwork);
    }
    return found;
  }, [playlistTracks, trackById]);

  const rows = useMemo<LibraryRow[]>(
    () =>
      playlists.map((playlist) => ({
        key: playlist.id,
        label: playlist.name,
        value: `${trackCounts.get(playlist.id) ?? 0} tracks`,
        icon: PlaylistIcon,
        artworkUri: artworkByPlaylist.get(playlist.id) ?? null,
        onPress: () => router.push(`/playlists/${playlist.id}`),
      })),
    [playlists, trackCounts, artworkByPlaylist],
  );

  return (
    <>
      <SectionCard
        title="Playlists"
        subtitle="Your custom collections"
        flush
        style={styles.fill}
        contentStyle={styles.fill}
        padding={Spacing.half}
        gap={Spacing.half}
        action={
          <AppButton
            label="New"
            icon={AddIcon}
            variant="ghost"
            size="small"
            onPress={() => setIsNaming(true)}
          />
        }>
        <LibraryRowList
          rows={rows}
          isLoading={!isLoaded}
          emptyMessage="No playlists yet"
          emptyDescription="Create one to group your favorite tracks."
          layout={layout}
        />
      </SectionCard>

      <NamePromptModal
        key={isNaming ? 'playlist-prompt-open' : 'playlist-prompt-closed'}
        visible={isNaming}
        title="New playlist"
        description="Give your playlist a name."
        value="New playlist"
        confirmLabel="Create"
        onCancel={() => setIsNaming(false)}
        onConfirm={(name) => {
          setIsNaming(false);
          void createPlaylist(name);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    minHeight: 0,
  },
});
