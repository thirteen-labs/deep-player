import { FolderIcon } from '@solar-icons/react-native/linear/folder';
import { ServerSquareIcon } from '@solar-icons/react-native/linear/server-square';
import { StarsIcon } from '@solar-icons/react-native/linear/stars';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { FolderSection } from '@/components/folders/folder-section';
import { ThemedText } from '@/components/themed-text';
import {
  EmptyState,
  LibraryTopBar,
  LoadingState,
  NowPlayingCard,
  Screen,
  SectionCard,
  SegmentedControl,
  SortMenuButton,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { SmartListsSection } from '@/features/media-lists/components';
import { useSettingsStore } from '@/features/settings/store/settings.store';
import { useTheme } from '@/hooks/use-theme';
import { useDbStore } from '@/lib/db/store';
import { useLayoutStore } from '@/stores/layout-store';
import { useSortStore } from '@/stores/sort-store';
import { countFolderTracks, createFolderTrackLookup } from '@/utils/folder-tracks';
import { formatBytes, formatCount } from '@/utils/format';
import { sortFolders } from '@/utils/sort';
import type { Track } from '@/lib/db/schema';

type FoldersSegment = 'smart' | 'folders' | 'storage';

const SEGMENTS: { value: FoldersSegment; label: string; icon: typeof StarsIcon }[] = [
  { value: 'smart', label: 'Smart Lists', icon: StarsIcon },
  { value: 'folders', label: 'Folders', icon: FolderIcon },
  { value: 'storage', label: 'Storage', icon: ServerSquareIcon },
];

/**
 * Folders hub (new-design.md §4–§6): smart video lists first, then physical
 * folders, then a library storage overview.
 */
export default function FoldersScreen() {
  const theme = useTheme();
  const load = useDbStore((s) => s.load);
  const folders = useDbStore((s) => s.folders);
  const tracks = useDbStore((s) => s.publicTracks);
  const folderTracks = useDbStore((s) => s.folderTracks);
  const isLoaded = useDbStore((s) => s.isLoaded);
  const smartListSort = useSortStore((s) => s.smartListSort);
  const showEmpty = useSettingsStore((s) => s.settings.folders.showEmpty);
  const listLayout = useLayoutStore((s) => s.listLayout);

  const [segment, setSegment] = useState<FoldersSegment>('smart');
  const { width } = useWindowDimensions();
  // Physical folders use a two-column grid on wide phones (§5). A list layout
  // leaves the column count undefined so the rows follow the top-bar switch.
  const folderColumns = listLayout === 'grid' ? (width >= 600 ? 2 : 1) : undefined;

  useEffect(() => {
    if (!isLoaded) void load();
  }, [isLoaded, load]);

  const folderCounts = useMemo(() => {
    const lookup = createFolderTrackLookup(tracks, folderTracks);
    const counts = new Map<string, number>();
    for (const folder of folders) {
      counts.set(folder.id, countFolderTracks(folder, lookup));
    }
    return counts;
  }, [folders, tracks, folderTracks]);

  const physicalFolders = useMemo(
    () =>
      folders
        .filter(
          (folder) =>
            folder.kind === 'folder' && (showEmpty || (folderCounts.get(folder.id) ?? 0) > 0),
        )
        .sort((a, b) => a.name.localeCompare(b.name)),
    [folderCounts, folders, showEmpty],
  );

  const smartFolders = useMemo(
    () =>
      sortFolders(
        folders.filter(
          (folder) =>
            folder.smartlistType === 'series' &&
            (showEmpty || (folderCounts.get(folder.id) ?? 0) > 0),
        ),
        smartListSort,
      ),
    [folderCounts, folders, smartListSort, showEmpty],
  );

  const openFolder = (id: string) => router.push(`/folders/${encodeURIComponent(id)}`);

  return (
    <Screen
      header={
        <LibraryTopBar
          title="Folders"
          showLayoutToggle
          showListActions={false}
          sort={<SortMenuButton accessibilityLabel="Smart lists" icon={StarsIcon} kind="smart" />}
        />
      }>
      <NowPlayingCard />

      <SegmentedControl
        variant="gradient"
        options={SEGMENTS}
        value={segment}
        onValueChange={setSegment}
        accessibilityLabel="Folders sections"
        style={[styles.segmentTrack, { backgroundColor: theme.backgroundElevated }]}
        segmentStyle={styles.segment}
      />

      {segment === 'smart' ? <SmartListsSection /> : null}

      {segment === 'folders' ? (
        <>
          <FolderSection
            title="Your folders"
            subtitle="Directories grouped from your library"
            folders={physicalFolders}
            counts={folderCounts}
            tracks={tracks}
            folderTracks={folderTracks}
            unit="videos"
            isLoading={!isLoaded}
            columns={folderColumns}
            emptyMessage="No folders yet"
            emptyDescription="Folders with videos appear here once your library is scanned."
            onOpen={openFolder}
          />
          {smartFolders.length > 0 ? (
            <FolderSection
              title="Smart folders"
              subtitle="Videos grouped by series name"
              folders={smartFolders}
              counts={folderCounts}
              tracks={tracks}
              folderTracks={folderTracks}
              unit="videos"
              isLoading={false}
              columns={folderColumns}
              emptyMessage="No smart folders yet"
              emptyDescription="Add videos with matching series names to build them automatically."
              onOpen={openFolder}
            />
          ) : null}
        </>
      ) : null}

      {segment === 'storage' ? <StorageOverview tracks={tracks} isLoaded={isLoaded} /> : null}
    </Screen>
  );
}

/**
 * Library storage overview (new-design.md §6). Reports only media indexed by
 * Deep Player — device-wide totals are not exposed to apps and are never faked.
 */
function StorageOverview({ tracks, isLoaded }: { tracks: Track[]; isLoaded: boolean }) {
  const theme = useTheme();

  const stats = useMemo(() => {
    let videoBytes = 0;
    let musicBytes = 0;
    let videoCount = 0;
    let musicCount = 0;
    for (const track of tracks) {
      if (track.mediaType === 'video') {
        videoBytes += track.size;
        videoCount += 1;
      } else {
        musicBytes += track.size;
        musicCount += 1;
      }
    }
    return { videoBytes, musicBytes, videoCount, musicCount, totalBytes: videoBytes + musicBytes };
  }, [tracks]);

  if (!isLoaded) {
    return <LoadingState message="Loading storage…" variant="block" />;
  }

  if (tracks.length === 0) {
    return (
      <EmptyState
        icon={ServerSquareIcon}
        message="No media yet"
        description="Add music and videos to see how much space your library uses."
      />
    );
  }

  const videoShare = stats.totalBytes > 0 ? stats.videoBytes / stats.totalBytes : 0;
  const musicShare = stats.totalBytes > 0 ? 1 - videoShare : 0;

  return (
    <SectionCard title="Library storage" subtitle="Media indexed by Deep Player" gap={Spacing.three}>
      <View style={styles.storageBar}>
        {stats.videoBytes > 0 ? (
          <View
            style={[
              styles.storageFill,
              { flex: videoShare, backgroundColor: theme.primary },
            ]}
          />
        ) : null}
        {stats.musicBytes > 0 ? (
          <View
            style={[
              styles.storageFill,
              { flex: musicShare, backgroundColor: theme.secondary },
            ]}
          />
        ) : null}
      </View>
      <View style={styles.legend}>
        <StorageLegend
          color={theme.primary}
          label="Videos"
          value={`${formatCount(stats.videoCount)} files · ${formatBytes(stats.videoBytes)}`}
        />
        <StorageLegend
          color={theme.secondary}
          label="Music"
          value={`${formatCount(stats.musicCount)} files · ${formatBytes(stats.musicBytes)}`}
        />
      </View>
      <ThemedText type="metadata" themeColor="textMuted">
        Total library media: {formatBytes(stats.totalBytes)}. Device-wide storage isn’t exposed
        to apps, so this covers only the media Deep Player has indexed.
      </ThemedText>
    </SectionCard>
  );
}

function StorageLegend({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <View style={styles.legendRow}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <ThemedText type="bodySmall" style={styles.legendLabel}>
        {label}
      </ThemedText>
      <ThemedText type="bodySmall" themeColor="textSecondary">
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  segmentTrack: {
    height: 48,
    borderRadius: 26,
    padding: Spacing.xs,
  },
  segment: {
    height: 40,
    borderRadius: 22,
    paddingHorizontal: Spacing.md,
    paddingVertical: 0,
  },
  storageBar: {
    flexDirection: 'row',
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
    gap: 2,
  },
  storageFill: {
    height: '100%',
  },
  legend: {
    gap: Spacing.sm,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendLabel: {
    flex: 1,
  },
});
