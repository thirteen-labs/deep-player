import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AlbumList, ArtistList, PlaylistList } from '@/components/music/library-lists';
import { MusicSortButton } from '@/components/music/music-sort-button';
import { MusicTabs, type MusicSection } from '@/components/music/music-tabs';
import { TrackBrowser } from '@/components/music/track-browser';
import { LibraryTopBar, NowPlayingCard, Screen, SearchBar } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useMediaLayout } from '@/features/media-lists/hooks';
import { useSettingsStore } from '@/features/settings/store/settings.store';
import { useDbStore } from '@/lib/db/store';
import { scanMedia } from '@/lib/library/scan';

const MUSIC_SECTIONS: MusicSection[] = [
  'songs',
  'playlists',
  'albums',
  'artists',
  'favorites',
];

// Custom tabs can remount a screen when it is revisited. Keep the automatic
// scan at module scope so tab switches never start another media scan.
let didScanMusic = false;

function isMusicSection(value: string): value is MusicSection {
  return MUSIC_SECTIONS.some((section) => section === value);
}

/** Music library: one route with inner tabs instead of duplicate list screens. */
export default function MusicScreen() {
  const params = useLocalSearchParams<{ section?: string }>();
  const requestedSection = String(params.section ?? '');
  const initialSection: MusicSection = isMusicSection(requestedSection)
    ? requestedSection
    : 'songs';
  const [tabState, setTabState] = useState({
    param: requestedSection,
    section: initialSection,
  });

  // Derive the active tab from the route param without mirroring it in an effect.
  const section =
    tabState.param === requestedSection
      ? tabState.section
      : isMusicSection(requestedSection)
        ? requestedSection
        : 'songs';
  const setSection = (next: MusicSection) =>
    setTabState({ param: requestedSection, section: next });

  // Every Music section keeps its own list or grid choice for the top-bar
  // switch, so picking grid for Albums does not change Songs.
  const songs = useMediaLayout('music:songs', 'music');
  const favorites = useMediaLayout('music:favorites', 'music');
  const playlists = useMediaLayout('music:playlists', 'music');
  const albums = useMediaLayout('music:albums', 'music');
  const artists = useMediaLayout('music:artists', 'music');
  const activeLayout =
    section === 'favorites'
      ? favorites
      : section === 'playlists'
        ? playlists
        : section === 'albums'
          ? albums
          : section === 'artists'
            ? artists
            : songs;

  // The search field sits in the header, so its term is kept here per list.
  const [queries, setQueries] = useState({ songs: '', favorites: '' });

  const tracks = useDbStore((s) => s.publicTracks);
  const isLoaded = useDbStore((s) => s.isLoaded);
  const error = useDbStore((s) => s.error);
  const load = useDbStore((s) => s.load);
  const autoScan = useSettingsStore((s) => s.settings.folders.autoScan);
  const settingsHydrated = useSettingsStore((s) => s.hydrated);
  const [scanError, setScanError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded) void load();
  }, [isLoaded, load]);

  const runScan = useCallback(
    async (force = false) => {
      setScanError(null);
      try {
        await scanMedia('music', { force, mode: 'delta' });
      } catch (scanError) {
        setScanError(String(scanError));
        console.warn('Music scan failed', scanError);
      }
    },
    [],
  );

  const retryScan = useCallback(
    (force = false) => {
      didScanMusic = false;
      return runScan(force);
    },
    [runScan],
  );

  useEffect(() => {
    if (!settingsHydrated || !autoScan || didScanMusic) return;
    didScanMusic = true;
    void (async () => {
      await runScan();
    })();
  }, [autoScan, runScan, settingsHydrated]);

  const libraryTracks = useMemo(() => tracks.filter((t) => t.mediaType !== 'video'), [tracks]);

  return (
    <Screen
      fullWidth
      scrollable={false}
      clearBottomBackground
      header={
        <LibraryTopBar
          title="Music"
          showLogo
          showLayoutToggle
          layout={activeLayout.layout}
          onLayoutToggle={() =>
            activeLayout.setLayout(
              activeLayout.layout === 'grid' ? 'list' : 'grid',
              activeLayout.preference.columns,
            )
          }

          sort={<MusicSortButton listKey={`music:${section}`} />}>
          <View style={styles.headerBlock}>
            <MusicTabs value={section} onValueChange={setSection} />
            {section === 'songs' || section === 'favorites' ? (
              <SearchBar
                value={queries[section]}
                onChangeText={(value) =>
                  setQueries((current) => ({ ...current, [section]: value }))
                }
                placeholder={section === 'favorites' ? 'Search favorites…' : 'Search songs…'}
                accessibilityLabel={
                  section === 'favorites' ? 'Search favorites' : 'Search songs'
                }
              />
            ) : null}
          </View>
        </LibraryTopBar>
      }>
      {section === 'songs' ? (
        <TrackBrowser
          title="Songs"
          tracks={libraryTracks}
          isLoading={!isLoaded}
          error={error ?? scanError}
          permissionDenied={/permission|denied/i.test(scanError ?? '')}
          onRetry={() => void (scanError ? retryScan(true) : load())}
          listKey="music:songs"
          paged
          showSearch={false}
          showTitle={false}
          showTopBarActions
          query={queries.songs}
          onQueryChange={(value) => setQueries((current) => ({ ...current, songs: value }))}
          layout={songs.layout}
          onLayoutChange={(next) => songs.setLayout(next, songs.preference.columns)}
        />
      ) : null}
      {section === 'favorites' ? (
        <TrackBrowser
          title="Favorites"
          tracks={libraryTracks}
          isLoading={!isLoaded}
          error={error ?? scanError}
          permissionDenied={/permission|denied/i.test(scanError ?? '')}
          onRetry={() => void (scanError ? retryScan(true) : load())}
          listKey="music:favorites"
          showSearch={false}
          showTitle={false}
          showTopBarActions
          query={queries.favorites}
          onQueryChange={(value) =>
            setQueries((current) => ({ ...current, favorites: value }))
          }
          layout={favorites.layout}
          onLayoutChange={(next) => favorites.setLayout(next, favorites.preference.columns)}
          lockedFilter={{ favoritesOnly: true }}
        />
      ) : null}
      {section === 'playlists' ? <PlaylistList /> : null}
      {section === 'albums' ? <AlbumList /> : null}
      {section === 'artists' ? <ArtistList /> : null}

      <NowPlayingCard />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerBlock: {
    flex: 1,
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
});
