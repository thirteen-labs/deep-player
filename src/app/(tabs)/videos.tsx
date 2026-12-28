import { FolderIcon } from '@solar-icons/react-native/linear/folder';
import { HeartIcon } from '@solar-icons/react-native/linear/heart';
import { PlayCircleIcon } from '@solar-icons/react-native/linear/play-circle';
import { SortVerticalIcon as SortIcon } from '@solar-icons/react-native/linear/sort-vertical';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  CategoryPills,
  LibraryTopBar,
  NowPlayingCard,
  Screen,
  SearchBar,
  SortMenuButton,
  type CategoryPillOption,
} from '@/components/ui';
import { VideoBrowser, type VideoScope } from '@/components/videos/video-browser';
import { Spacing } from '@/constants/theme';
import { useSettingsStore } from '@/features/settings/store/settings.store';
import { useDbStore } from '@/lib/db/store';
import { useMediaLayout } from '@/features/media-lists/hooks';
import { scanMedia } from '@/lib/library/scan';

const SCOPES: readonly CategoryPillOption<VideoScope>[] = [
  { value: 'all', label: 'All', icon: PlayCircleIcon },
  { value: 'folders', label: 'Folders', icon: FolderIcon },
  { value: 'favorites', label: 'Favorites', icon: HeartIcon },
];

// Custom tabs can remount a screen when it is revisited. Keep the automatic
// scan at module scope so tab switches never start another media scan.
let didScanVideos = false;

/** Video library tab. */
export default function VideosScreen() {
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
  // The filter pills and the search field live in the header, so their state
  // is owned here and passed down to the browser.
  const [scope, setScope] = useState<VideoScope>('all');
  const [query, setQuery] = useState('');
  // Same per-list layout the list toolbar changes, so the tab keeps the grid
  // default and remembers the choice for this list.
  const { layout, setLayout, preference } = useMediaLayout('video:all', 'video');

  const videos = useMemo(() => tracks.filter((track) => track.mediaType === 'video'), [tracks]);

  const runScan = useCallback(async (force = false) => {
    setScanError(null);
          try {
      await scanMedia('video', { force, mode: 'delta' });
    } catch (scanError) {
      setScanError(String(scanError));
      console.warn('Video scan failed', scanError);
    }
  }, []);

  const retryScan = useCallback(() => {
    didScanVideos = false;
    return runScan(true);
  }, [runScan]);

  useEffect(() => {
    if (!settingsHydrated || !autoScan || didScanVideos) return;
    didScanVideos = true;
    void (async () => {
      await runScan();
    })();
  }, [autoScan, runScan, settingsHydrated]);

  return (
    <Screen
      fullWidth
      scrollable={false}
      clearBottomBackground
      header={
        <LibraryTopBar
          title="Videos"
          showLayoutToggle
          layout={layout}
          onLayoutToggle={() =>
            setLayout(layout === 'grid' ? 'list' : 'grid', preference.columns)
          }
          sort={<SortMenuButton accessibilityLabel="Sort by" icon={SortIcon} kind="universal" />}>
          <View style={styles.headerBlock}>
            <CategoryPills
              options={SCOPES}
              value={scope}
              onValueChange={setScope}
              accessibilityLabel="Video filters"
            />
            <SearchBar
              value={query}
              onChangeText={setQuery}
              placeholder="Search videos…"
              accessibilityLabel="Search videos"
            />
          </View>
        </LibraryTopBar>
      }>
      <VideoBrowser
        videos={videos}
        isLoading={!isLoaded}
        error={error ?? scanError}
        permissionDenied={/permission|denied/i.test(scanError ?? '')}
        onRetry={retryScan}
        listKey="video:all"
        paged
        showSearch={false}
        showTitle={false}
        showTopBarActions
        scope={scope}
        query={query}
        onQueryChange={setQuery}
        layout={layout}
        onLayoutChange={(next) => setLayout(next, preference.columns)}
        showContinueWatching
      />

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
