import { FlashList } from '@shopify/flash-list';
import { router, useLocalSearchParams } from 'expo-router';
import { AlbumIcon } from '@solar-icons/react-native/linear/album';
import { AltArrowRightIcon } from '@solar-icons/react-native/linear/alt-arrow-right';
import { FolderIcon } from '@solar-icons/react-native/linear/folder';
import { HistoryIcon } from '@solar-icons/react-native/linear/history';
import { MagnifierIcon } from '@solar-icons/react-native/linear/magnifier';
import { MusicLibraryIcon } from '@solar-icons/react-native/linear/music-library';
import { MusicNoteIcon } from '@solar-icons/react-native/linear/music-note';
import { PlaylistIcon } from '@solar-icons/react-native/linear/playlist';
import { StarsIcon } from '@solar-icons/react-native/linear/stars';
import { UserRoundedIcon } from '@solar-icons/react-native/linear/user-rounded';
import { VideoLibraryIcon } from '@solar-icons/react-native/linear/video-library';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { TrackRow } from '@/components/track-row';
import {
  AppButton,
  CategoryPills,
  EmptyState,
  InfoRow,
  LoadingState,
  Screen,
  SearchBar,
  SectionCard,
  ThemedIcon,
  TopBar,
  type AppIcon,
  type CategoryPillOption,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useDebouncedValue } from '@/features/media-lists/hooks';
import { getSystemSmartLists, videoSubtitle } from '@/features/media-lists/services';
import { useMediaListStore } from '@/features/media-lists/store';
import type { SmartList } from '@/features/media-lists/types';
import type { AlbumRow, Folder, Playlist, Track } from '@/lib/db/schema';
import { useDbStore } from '@/lib/db/store';
import { perfTimedSync } from '@/lib/perf';
import { useSettingsStore } from '@/features/settings/store/settings.store';
import { useTheme } from '@/hooks/use-theme';
import { usePlayerStore } from '@/stores/player-store';
import { useSearchHistoryStore } from '@/stores/search-history-store';
import { useSearchQueryStore } from '@/stores/search-query-store';
import { openTrackSheet } from '@/stores/track-sheet-store';
import { SEARCH_RESULT_LIMIT, searchLibrary } from '@/utils/search';
import { withAlpha } from '@/utils/color';

/** Result groups the pills can narrow to (new-design.md §9). */
type SearchFilter = 'all' | 'artists' | 'albums';

const FILTERS: readonly CategoryPillOption<SearchFilter>[] = [
  { value: 'all', label: 'All', icon: MusicLibraryIcon },
  { value: 'artists', label: 'Artists', icon: UserRoundedIcon },
  { value: 'albums', label: 'Albums', icon: AlbumIcon },
];

/** One flat row in the virtualized results list. */
type SearchRow =
  | { kind: 'section'; key: string; title: string; icon: AppIcon; count: number }
  | { kind: 'song'; key: string; track: Track }
  | { kind: 'video'; key: string; track: Track }
  | { kind: 'artist'; key: string; artist: string }
  | { kind: 'album'; key: string; album: AlbumRow }
  | { kind: 'playlist'; key: string; playlist: Playlist }
  | { kind: 'folder'; key: string; folder: Folder }
  | { kind: 'smart'; key: string; list: SmartList }
  | { kind: 'note'; key: string };

/** Universal search across songs, videos, artists, albums, playlists and folders. */
export default function SearchScreen() {
  const params = useLocalSearchParams<{ q?: string }>();
  const query = useSearchQueryStore((s) => s.query);
  const setQuery = useSearchQueryStore((s) => s.setQuery);
  const [filter, setFilter] = useState<SearchFilter>('all');

  const tracks = useDbStore((s) => s.publicTracks);
  const artists = useDbStore((s) => s.artists);
  const albums = useDbStore((s) => s.albums);
  const playlists = useDbStore((s) => s.playlists);
  const folders = useDbStore((s) => s.folders);
  const positions = useDbStore((s) => s.playbackPositions);
  const customSmartLists = useMediaListStore((s) => s.customSmartLists);
  const longVideoMinutes = useSettingsStore((s) => s.settings.folders.longVideoMinutes);
  const isLoaded = useDbStore((s) => s.isLoaded);
  const error = useDbStore((s) => s.error);
  const load = useDbStore((s) => s.load);
  const play = usePlayerStore((s) => s.play);
  const setQueue = usePlayerStore((s) => s.setQueue);
  const activeTrackId = usePlayerStore((s) => s.track?.id);
  const historyTerms = useSearchHistoryStore((s) => s.terms);
  const addSearchTerm = useSearchHistoryStore((s) => s.add);
  const clearHistory = useSearchHistoryStore((s) => s.clear);

  useEffect(() => {
    if (!isLoaded) void load();
  }, [isLoaded, load]);

  // A deep link supplies the initial query; later visits keep whatever the
  // user last typed because the query now lives in the store.
  useEffect(() => {
    const incoming = typeof params.q === 'string' ? params.q : '';
    if (incoming && incoming !== useSearchQueryStore.getState().query) setQuery(incoming);
  }, [params.q, setQuery]);

  // Save a term once the user stops typing, so history reflects real searches.
  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return;
    const timer = setTimeout(() => addSearchTerm(term), 1500);
    return () => clearTimeout(timer);
  }, [addSearchTerm, query]);

  // Searching the whole library on every keystroke stutters on large
  // libraries; the media lists already debounce at 250ms. The input stays
  // bound to the immediate query so typing never lags, only results do.
  const debouncedQuery = useDebouncedValue(query, 250);

  const results = useMemo(
    () =>
      perfTimedSync('search:duration', () =>
        searchLibrary(debouncedQuery, {
          tracks,
          artists,
          albums,
          playlists,
          folders,
          smartLists: [...getSystemSmartLists(longVideoMinutes), ...customSmartLists],
        }),
      ),
    [albums, artists, customSmartLists, debouncedQuery, folders, longVideoMinutes, playlists, tracks],
  );
  const hasQuery = debouncedQuery.trim().length > 0;

  // The pills narrow the result groups: All keeps every group, Artists and
  // Albums keep their group and hide the rest.
  const shows = {
    songs: filter === 'all',
    videos: filter === 'all',
    artists: filter !== 'albums',
    albums: filter !== 'artists',
    playlists: filter === 'all',
    folders: filter === 'all',
    smartLists: filter === 'all',
  };
  const visibleCount =
    (shows.songs ? results.songs.length : 0) +
    (shows.videos ? results.videos.length : 0) +
    (shows.artists ? results.artists.length : 0) +
    (shows.albums ? results.albums.length : 0) +
    (shows.playlists ? results.playlists.length : 0) +
    (shows.folders ? results.folders.length : 0) +
    (shows.smartLists ? results.smartLists.length : 0);

  // Flat row list for the virtualized results, built once per result change.
  const resultRows = useMemo<SearchRow[]>(() => {
    if (!hasQuery || visibleCount === 0) return [];
    const rows: SearchRow[] = [];
    const section = (kind: string, title: string, icon: AppIcon, count: number) =>
      rows.push({ kind: 'section', key: `section:${kind}`, title, icon, count });

    if (shows.songs && results.songs.length > 0) {
      section('songs', 'Songs', MusicNoteIcon, results.songs.length);
      for (const track of results.songs) {
        rows.push({ kind: 'song', key: `song:${track.id}`, track });
      }
    }
    if (shows.videos && results.videos.length > 0) {
      section('videos', 'Videos', VideoLibraryIcon, results.videos.length);
      for (const track of results.videos) {
        rows.push({ kind: 'video', key: `video:${track.id}`, track });
      }
    }
    if (shows.artists && results.artists.length > 0) {
      section('artists', 'Artists', UserRoundedIcon, results.artists.length);
      for (const artist of results.artists) {
        rows.push({ kind: 'artist', key: `artist:${artist}`, artist });
      }
    }
    if (shows.albums && results.albums.length > 0) {
      section('albums', 'Albums', AlbumIcon, results.albums.length);
      for (const album of results.albums) {
        rows.push({ kind: 'album', key: `album:${album.artist}/${album.title}`, album });
      }
    }
    if (shows.playlists && results.playlists.length > 0) {
      section('playlists', 'Playlists', PlaylistIcon, results.playlists.length);
      for (const playlist of results.playlists) {
        rows.push({ kind: 'playlist', key: `playlist:${playlist.id}`, playlist });
      }
    }
    if (shows.folders && results.folders.length > 0) {
      section('folders', 'Folders', FolderIcon, results.folders.length);
      for (const folder of results.folders) {
        rows.push({ kind: 'folder', key: `folder:${folder.id}`, folder });
      }
    }
    if (shows.smartLists && results.smartLists.length > 0) {
      section('smartLists', 'Smart Lists', StarsIcon, results.smartLists.length);
      for (const list of results.smartLists) {
        rows.push({ kind: 'smart', key: `smart:${list.id}`, list });
      }
    }
    rows.push({ kind: 'note', key: 'note' });
    return rows;
  }, [hasQuery, results, shows.albums, shows.artists, shows.folders, shows.playlists, shows.smartLists, shows.songs, shows.videos, visibleCount]);

  // Browse rows shown before typing: one row per library category, with the
  // number of items it holds.
  const browseRows = useMemo<
    {
      key: string;
      label: string;
      icon: AppIcon;
      count: number;
      onPress: () => void;
    }[]
  >(() => {
    let trackCount = 0;
    let videoCount = 0;
    for (const track of tracks) {
      if (track.mediaType === 'video') videoCount += 1;
      else trackCount += 1;
    }
    return [
      {
        key: 'artists',
        label: 'Artists',
        icon: UserRoundedIcon,
        count: artists.length,
        onPress: () => router.push({ pathname: '/music', params: { section: 'artists' } }),
      },
      {
        key: 'albums',
        label: 'Albums',
        icon: AlbumIcon,
        count: albums.length,
        onPress: () => router.push({ pathname: '/music', params: { section: 'albums' } }),
      },
      {
        key: 'playlists',
        label: 'Playlists',
        icon: PlaylistIcon,
        count: playlists.length,
        onPress: () => router.push({ pathname: '/music', params: { section: 'playlists' } }),
      },
      {
        key: 'tracks',
        label: 'Tracks',
        icon: MusicNoteIcon,
        count: trackCount,
        onPress: () => router.push({ pathname: '/music', params: { section: 'songs' } }),
      },
      {
        key: 'videos',
        label: 'Videos',
        icon: VideoLibraryIcon,
        count: videoCount,
        onPress: () => router.push('/videos'),
      },
    ].filter((row) => filter === 'all' || row.key === filter);
  }, [albums.length, artists.length, filter, playlists.length, tracks]);

  const renderResultRow = (item: SearchRow) => {
    switch (item.kind) {
      case 'section':
        return (
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIcon}>
              <ThemedIcon icon={item.icon} size={16} color="tint" />
            </View>
            <ThemedText type="label">{item.title}</ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              {item.count} result{item.count === 1 ? '' : 's'}
            </ThemedText>
          </View>
        );
      case 'song': {
        const songIndex = results.songs.findIndex((track) => track.id === item.track.id);
        return (
          <TrackRow
            track={item.track}
            active={activeTrackId === item.track.id}
            onPress={() => {
              if (songIndex >= 0) setQueue(results.songs, songIndex);
              play(item.track);
            }}
            onLongPress={() => openTrackSheet(item.track)}
          />
        );
      }
      case 'video':
        return (
          <InfoRow
            label={item.track.title || item.track.uri}
            subtitle={videoSubtitle(item.track, positions[item.track.id] ?? 0)}
            icon={VideoLibraryIcon}
            value="Play"
            valueColor="textSecondary"
            onPress={() => router.push(`/videos/${encodeURIComponent(item.track.id)}`)}
            onLongPress={() => openTrackSheet(item.track)}
          />
        );
      case 'artist':
        return (
          <InfoRow
            label={item.artist}
            icon={UserRoundedIcon}
            onPress={() => router.push(`/artists/${encodeURIComponent(item.artist)}`)}
          />
        );
      case 'album':
        return (
          <InfoRow
            label={item.album.title || 'Untitled album'}
            subtitle={item.album.artist || undefined}
            icon={AlbumIcon}
            onPress={() =>
              router.push(
                `/albums/${encodeURIComponent(item.album.artist || '_')}/${encodeURIComponent(item.album.title)}`,
              )
            }
          />
        );
      case 'playlist':
        return (
          <InfoRow
            label={item.playlist.name}
            icon={PlaylistIcon}
            onPress={() => router.push(`/playlists/${item.playlist.id}`)}
          />
        );
      case 'folder':
        return (
          <InfoRow
            label={item.folder.name}
            subtitle={item.folder.mediaType === 'video' ? 'Videos' : 'Music'}
            icon={FolderIcon}
            onPress={() => router.push(`/folders/${encodeURIComponent(item.folder.id)}`)}
          />
        );
      case 'smart':
        return (
          <InfoRow
            label={item.list.name}
            subtitle={item.list.description || 'Saved search'}
            icon={StarsIcon}
            onPress={() => router.push(`/smart-lists/${encodeURIComponent(item.list.id)}`)}
          />
        );
      case 'note':
        return (
          <ThemedText type="caption" themeColor="textSecondary" style={styles.note}>
            Showing up to {SEARCH_RESULT_LIMIT} results per category.
          </ThemedText>
        );
    }
  };

  return (
    <Screen
      scrollable={false}
      header={<TopBar title="Search" showBack showSearch={false} />}>
      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder="Search songs, videos, lists, artists…"
        accessibilityLabel="Search your library"
        autoFocus
      />

      <CategoryPills
        options={FILTERS}
        value={filter}
        onValueChange={setFilter}
        accessibilityLabel="Search filters"
      />

      {error ? (
        <EmptyState
          icon={MagnifierIcon}
          message="Library unavailable"
          description={error}
          action={<AppButton label="Retry" onPress={() => void load()} />}
        />
      ) : !isLoaded ? (
        <LoadingState message="Loading library…" />
      ) : !hasQuery ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.browseContent}>
          {historyTerms.length > 0 ? (
            <SectionCard
              title="Recent searches"
              icon={HistoryIcon}
              iconSize={18}
              gap={Spacing.xs}
              action={
                <AppButton
                  label="Clear"
                  accessibilityLabel="Clear search history"
                  variant="ghost"
                  size="small"
                  onPress={clearHistory}
                />
              }>
              {historyTerms.map((term) => (
                <InfoRow
                  key={term}
                  label={term}
                  icon={MagnifierIcon}
                  onPress={() => setQuery(term)}
                />
              ))}
            </SectionCard>
          ) : null}

          {browseRows.length > 0 ? (
            <SectionCard title="Your library" icon={MagnifierIcon} iconSize={18} gap={Spacing.xs}>
              {browseRows.map((row) => (
                <CategoryRow
                  key={row.key}
                  label={row.label}
                  count={row.count}
                  icon={row.icon}
                  onPress={row.onPress}
                />
              ))}
            </SectionCard>
          ) : (
            <EmptyState
              message="Nothing to browse yet"
              description="Add media to your library, then search it here."
            />
          )}
        </ScrollView>
      ) : visibleCount === 0 ? (
        <EmptyState
          icon={MagnifierIcon}
          message={filter === 'all' ? 'No results found' : `No ${filter} found`}
          description="Try a different title, artist, album, list or folder name."
        />
      ) : (
        <FlashList
          style={styles.resultsList}
          data={resultRows}
          keyExtractor={(item) => item.key}
          renderItem={({ item }) => renderResultRow(item)}
          contentContainerStyle={styles.resultsContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </Screen>
  );
}

/** Library category row: tinted icon badge, number of items, chevron. */
function CategoryRow({
  label,
  count,
  icon,
  onPress,
}: {
  label: string;
  count: number;
  icon: AppIcon;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <InfoRow
      label={label}
      subtitle={`${count} found`}
      leading={
        <View style={[styles.badge, { backgroundColor: withAlpha(theme.tint, 0.16) }]}>
          <ThemedIcon icon={icon} size={20} color="tint" />
        </View>
      }
      value={<ThemedIcon icon={AltArrowRightIcon} size={18} color="textMuted" />}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  browseContent: {
    gap: Spacing.four,
    paddingBottom: Spacing.xl,
  },
  resultsList: {
    flex: 1,
    minHeight: 0,
  },
  resultsContent: {
    paddingBottom: Spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xs,
  },
  sectionIcon: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: {
    paddingTop: Spacing.md,
  },
  badge: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
