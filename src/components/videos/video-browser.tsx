import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { CheckCircleIcon } from '@solar-icons/react-native/linear/check-circle';
import { CloseIcon } from '@solar-icons/react-native/linear/close';
import { MenuDotsIcon } from '@solar-icons/react-native/linear/menu-dots';
import { PlayCircleIcon } from '@solar-icons/react-native/linear/play-circle';
import { PlayIcon } from '@solar-icons/react-native/linear/play';
import { VideoLibraryIcon } from '@solar-icons/react-native/linear/video-library';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppBottomSheet, AppButton, ContinueCard, IconButton, MediaArtwork, MediaItemNotice, PressableScale, SelectionBadge, ThemedIcon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { IconSize, Radius } from '@/constants/typography';
import { useSettingsStore } from '@/features/settings/store/settings.store';
import { useTheme } from '@/hooks/use-theme';
import { useDbStore, type Track } from '@/lib/db/store';
import { openTrackSheet } from '@/stores/track-sheet-store';
import { getContinueItems } from '@/utils/continue';
import { formatTime } from '@/utils/format';
import { withAlpha } from '@/utils/color';

import {
  MediaFilterSheet,
  MediaListStateView,
  MediaListToolbar,
  MediaSelectionBar,
} from '@/features/media-lists/components';
import {
  useAdaptiveColumns,
  useLegacySortBridge,
  useLibraryMediaContext,
  useMediaFilter,
  useMediaLayout,
  useMediaListState,
  useMediaQuery,
  useMediaSelection,
  useMediaSort,
  useMissingMediaIds,
} from '@/features/media-lists/hooks';
import { deleteConfirmationMessage, videoSubtitle } from '@/features/media-lists/services';
import { resolutionLabel, type MediaFilter } from '@/features/media-lists/types';

type VideoBrowserProps = {
  title?: string;
  videos: Track[];
  isLoading?: boolean;
  error?: string | null;
  permissionDenied?: boolean;
  /** Re-runs the media scan after a failure. */
  onRetry?: () => void;
  listKey?: string;
  showSearch?: boolean;
  /** Shows the dedicated Continue Watching rail (new-design.md §8.4). */
  showContinueWatching?: boolean;
};

/** Responsive video grid/list backed by the shared media-list engine. */
export function VideoBrowser({
  title = 'Videos',
  videos,
  isLoading = false,
  error,
  permissionDenied = false,
  onRetry,
  listKey = 'video:all',
  showSearch = true,
  showContinueWatching = false,
}: VideoBrowserProps) {
  const resolvedKey = `video:${listKey.replace(/^video:/, '')}`;
  useLegacySortBridge(resolvedKey, 'video');
  const { sort } = useMediaSort(resolvedKey, 'video');
  const { filter, setFilter, clearFilter } = useMediaFilter(resolvedKey);
  const { layout, setLayout, preference } = useMediaLayout(resolvedKey, 'video');
  const context = useLibraryMediaContext();
  const hideArtwork = useSettingsStore((s) => s.settings.privacy.hideSensitiveThumbnails);
  const hideRecentMedia = useSettingsStore((s) => s.settings.privacy.hideRecentMedia);
  const columns = useAdaptiveColumns(preference.columns);

  const [query, setQuery] = useState('');
  const [sheetVersion, setSheetVersion] = useState(0);
  const filterSheetRef = useRef<ComponentRef<typeof AppBottomSheet>>(null);

  const effectiveFilter = useMemo<MediaFilter>(
    () => ({ ...filter, mediaTypes: ['video'] }),
    [filter],
  );
  const { items: visibleVideos, total } = useMediaQuery(videos, {
    search: query,
    filter: effectiveFilter,
    sort,
    context,
  });

  const selection = useMediaSelection(visibleVideos);
  const missingIds = useMissingMediaIds(visibleVideos);
  const state = useMediaListState({
    isLoading,
    error,
    count: visibleVideos.length,
    permissionDenied,
    search: query,
    missingCount: missingIds.size,
  });
  const filterActive = Object.keys(filter).length > 0;
  const deleteTracks = useDbStore((s) => s.deleteTracks);

  const openVideo = (track: Track) => router.push(`/videos/${encodeURIComponent(track.id)}`);

  const playSelected = () => {
    const first = selection.selectedItems[0];
    if (!first) return;
    openVideo(first);
    selection.clear();
  };

  const confirmDelete = () => {
    const items = selection.selectedItems;
    if (items.length === 0) return;
    Alert.alert('Remove from library?', deleteConfirmationMessage(items), [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          await deleteTracks(items.map((item) => item.id));
          selection.clear();
        },
      },
    ]);
  };

  const openFilters = () => {
    setSheetVersion((value) => value + 1);
    filterSheetRef.current?.present();
  };

  // Dedicated Continue Watching rail (new-design.md §8.4): resumable videos
  // from the detached library context, newest playback first. Hidden while
  // searching, filtering or selecting so it never fights the list state.
  const continueItems = useMemo(
    () =>
      showContinueWatching && !hideRecentMedia
        ? getContinueItems(
            videos,
            context.playbackPositions ?? {},
            context.lastPlayedAt ?? {},
            'video',
            8,
          )
        : [],
    [context, hideRecentMedia, showContinueWatching, videos],
  );

  const continueHeader =
    continueItems.length > 0 &&
    !selection.selectionMode &&
    !query.trim() &&
    !filterActive ? (
      <View style={styles.continueSection}>
        <ThemedText type="heading">Continue Watching</ThemedText>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.continueContent}>
          {continueItems.map((item) => (
            <ContinueCard
              key={item.track.id}
              item={item}
              mediaType="video"
              onPress={() => openVideo(item.track)}
            />
          ))}
        </ScrollView>
      </View>
    ) : undefined;

  return (
    <View style={styles.container}>
      <MediaListToolbar
        query={query}
        onQueryChange={setQuery}
        showSearch={showSearch}
        placeholder={`Search ${title.toLowerCase()}…`}
        onFilterPress={openFilters}
        onSearchAll={() => router.push(`/search?q=${encodeURIComponent(query)}`)}
        filterActive={filterActive}
        resultCount={state ? undefined : total}
        action={
          <View style={styles.toolbarActions}>
            <AppButton
              label={selection.selectionMode ? 'Cancel' : 'Select'}
              icon={selection.selectionMode ? CloseIcon : CheckCircleIcon}
              variant="ghost"
              size="small"
              onPress={selection.selectionMode ? selection.clear : () => selection.enterSelection()}
            />
            <AppButton
              label={layout === 'grid' ? 'List' : 'Grid'}
              variant="ghost"
              size="small"
              onPress={() => setLayout(layout === 'grid' ? 'list' : 'grid', preference.columns)}
            />
          </View>
        }
      />

      {selection.selectionMode ? (
        <MediaSelectionBar
          count={selection.count}
          allSelected={selection.count >= visibleVideos.length && visibleVideos.length > 0}
          onSelectAll={selection.selectAll}
          onClear={selection.clear}
          onPlay={playSelected}
          playLabel="Play first"
          onDelete={confirmDelete}
        />
      ) : null}

      {state ? (
        <MediaListStateView
          kind={state}
          message={state === 'empty' ? `No ${title.toLowerCase()} yet.` : undefined}
          description={
            state === 'error'
              ? error ?? undefined
              : state === 'search'
                ? 'Try a different search term or clear your filters.'
                : undefined
          }
          action={
            state === 'error' && onRetry ? (
              <AppButton label="Retry" variant="ghost" size="small" onPress={onRetry} />
            ) : state === 'search' || (state === 'empty' && (filterActive || query.length > 0)) ? (
              <AppButton
                label="Clear filters"
                variant="ghost"
                size="small"
                onPress={() => {
                  setQuery('');
                  clearFilter();
                }}
              />
            ) : undefined
          }
        />
      ) : (
        <View style={styles.list}>
          <FlashList
            data={visibleVideos}
            keyExtractor={(item) => item.id}
            numColumns={layout === 'grid' ? columns : 1}
            ListHeaderComponent={continueHeader}
            renderItem={({ item }) =>
              layout === 'grid' ? (
                <VideoTile
                  track={item}
                  position={context.playbackPositions?.[item.id] ?? 0}
                  selected={selection.selectedIds.has(item.id)}
                  selectionMode={selection.selectionMode}
                  onPress={() => selection.handlePress(item.id, () => openVideo(item))}
                  onLongPress={() => selection.handleLongPress(item.id)}
                  onMorePress={() => openTrackSheet(item)}
                  notice={
                    missingIds.has(item.id)
                      ? 'File unavailable'
                      : !hideArtwork && !item.artworkUri
                        ? 'No thumbnail'
                        : undefined
                  }
                />
              ) : (
                <VideoRow
                  track={item}
                  position={context.playbackPositions?.[item.id] ?? 0}
                  selected={selection.selectedIds.has(item.id)}
                  selectionMode={selection.selectionMode}
                  onPress={() => selection.handlePress(item.id, () => openVideo(item))}
                  onLongPress={() => selection.handleLongPress(item.id)}
                  onMorePress={() => openTrackSheet(item)}
                  notice={
                    missingIds.has(item.id)
                      ? 'File unavailable'
                      : !hideArtwork && !item.artworkUri
                        ? 'No thumbnail'
                        : undefined
                  }
                />
              )
            }
            extraData={{
              selectedIds: selection.selectedIds,
              selectionMode: selection.selectionMode,
              layout,
            }}
          />
        </View>
      )}

      <AppBottomSheet
        ref={filterSheetRef}
        title={`Filter ${title.toLowerCase()}`}
        icon={VideoLibraryIcon}
        scrollable
        snapPoints={['85%']}>
        <MediaFilterSheet
          key={sheetVersion}
          initialFilter={filter}
          mediaType="video"
          availableMediaTypes={['video']}
          onApply={(next) => {
            setFilter(next);
            filterSheetRef.current?.dismiss();
          }}
          onReset={() => {
            clearFilter();
            filterSheetRef.current?.dismiss();
          }}
        />
      </AppBottomSheet>
    </View>
  );
}

function VideoTile({
  track,
  position,
  selected,
  selectionMode,
  onPress,
  onLongPress,
  onMorePress,
  notice,
}: {
  track: Track;
  position: number;
  selected: boolean;
  selectionMode: boolean;
  onPress: () => void;
  onLongPress: () => void;
  onMorePress: () => void;
  notice?: string;
}) {
  const theme = useTheme();
  const ratio = track.durationMs > 0 ? Math.min(1, position / (track.durationMs / 1000)) : 0;

  return (
    <View style={styles.gridItem}>
      <View style={styles.tile}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`${selectionMode ? 'Select' : 'Play'} ${track.title || track.uri}`}
          accessibilityState={{ selected: selectionMode && selected }}
          accessibilityActions={[{ name: 'longpress' }]}
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === 'longpress') onLongPress();
          }}
          onPress={onPress}
          onLongPress={onLongPress}
          style={styles.tileMain}>
          <View style={styles.artworkWrap}>
            <MediaArtwork
              uri={track.artworkUri}
              size={72}
              radius={Radius.lg}
              fallbackIcon={VideoLibraryIcon}
              style={styles.tileArtwork}
            />
            {ratio > 0 ? (
              <View style={styles.playIndicator} pointerEvents="none">
                <ThemedIcon icon={PlayCircleIcon} size={40} color="#FFFFFF" />
              </View>
            ) : null}
            {track.durationMs > 0 ? (
              <View style={styles.durationBadge} pointerEvents="none">
                <ThemedText type="navLabel" style={styles.badgeText}>
                  {formatTime(track.durationMs / 1000)}
                </ThemedText>
              </View>
            ) : null}
            {ratio > 0 ? (
              <View style={[styles.progressTrack, { backgroundColor: withAlpha(theme.background, 0.5) }]}>
                <View style={[styles.progressFill, { backgroundColor: theme.tint, width: `${ratio * 100}%` }]} />
              </View>
            ) : null}
          </View>
          <ThemedText type="label" numberOfLines={2} style={styles.tileTitle}>
            {track.title || track.uri}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
            {videoSubtitle(track, position, [resolutionLabel(track)])}
          </ThemedText>
          {notice ? <MediaItemNotice label={notice} /> : null}
        </PressableScale>

        {selectionMode ? <SelectionBadge selected={selected} overlay /> : null}
        {!selectionMode ? (
          <IconButton
            icon={MenuDotsIcon}
            accessibilityLabel={`More options for ${track.title || track.uri}`}
            size={44}
            iconSize={IconSize.md}
            variant="plain"
            style={styles.tileMore}
            onPress={onMorePress}
          />
        ) : null}
      </View>
    </View>
  );
}

function VideoRow({
  track,
  position,
  selected,
  selectionMode,
  onPress,
  onLongPress,
  onMorePress,
  notice,
}: {
  track: Track;
  position: number;
  selected: boolean;
  selectionMode: boolean;
  onPress: () => void;
  onLongPress: () => void;
  onMorePress: () => void;
  notice?: string;
}) {
  const theme = useTheme();
  const ratio = track.durationMs > 0 ? Math.min(1, position / (track.durationMs / 1000)) : 0;

  return (
    <View
      style={[
        styles.row,
        { backgroundColor: selected ? theme.backgroundSelected : 'transparent', borderRadius: Radius.md },
      ]}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`${selectionMode ? 'Select' : 'Play'} ${track.title || track.uri}`}
        accessibilityState={{ selected: selectionMode && selected }}
        accessibilityActions={[{ name: 'longpress' }]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'longpress') onLongPress();
        }}
        onPress={onPress}
        onLongPress={onLongPress}
        style={styles.rowMain}>
        {selectionMode ? (
          <SelectionBadge selected={selected} />
        ) : (
          <View style={styles.artworkWrap}>
            <MediaArtwork
              uri={track.artworkUri}
              size={48}
              radius={10}
              fallbackIcon={VideoLibraryIcon}
            />
            {ratio > 0 ? (
              <View style={[styles.progressTrack, { backgroundColor: withAlpha(theme.background, 0.5) }]}>
                <View style={[styles.progressFill, { backgroundColor: theme.tint, width: `${ratio * 100}%` }]} />
              </View>
            ) : null}
          </View>
        )}
        <View style={styles.rowCopy}>
          <ThemedText type="label" numberOfLines={1}>
            {track.title || track.uri}
          </ThemedText>
          <ThemedText type="bodySmall" themeColor="textSecondary" numberOfLines={1}>
            {videoSubtitle(track, position, [resolutionLabel(track)])}
          </ThemedText>
          {notice ? <MediaItemNotice label={notice} /> : null}
        </View>
      </PressableScale>
      {!selectionMode ? (
        <IconButton
          icon={PlayIcon}
          accessibilityLabel={`Play ${track.title || track.uri}`}
          size={44}
          iconSize={IconSize.md}
          variant="plain"
          onPress={onPress}
        />
      ) : null}
      {!selectionMode ? (
        <IconButton
          icon={MenuDotsIcon}
          accessibilityLabel={`More options for ${track.title || track.uri}`}
          size={44}
          iconSize={IconSize.md}
          variant="plain"
          onPress={onMorePress}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: Spacing.two,
  },
  toolbarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  list: {
    flex: 1,
    minHeight: 0,
  },
  continueSection: {
    paddingHorizontal: Spacing.two,
    paddingTop: Spacing.three,
    gap: Spacing.two,
  },
  continueContent: {
    gap: Spacing.two,
    paddingRight: Spacing.two,
  },
  gridItem: {
    flex: 1,
    minWidth: 0,
    padding: Spacing.one,
  },
  tile: {
    borderRadius: Radius.md,
    padding: Spacing.one,
    gap: Spacing.one,
  },
  tileMain: {
    gap: Spacing.one,
  },
  tileTitle: {
    marginTop: Spacing.half,
  },
  artworkWrap: {
    position: 'relative',
    width: '100%',
  },
  tileArtwork: {
    width: '100%',
    height: undefined,
    aspectRatio: 16 / 9,
    alignSelf: 'stretch',
  },
  playIndicator: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  durationBadge: {
    position: 'absolute',
    right: Spacing.two,
    bottom: Spacing.two,
    paddingHorizontal: Spacing.one,
    paddingVertical: Spacing.half,
    borderRadius: Radius.sm,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  badgeText: {
    color: '#FFFFFF',
  },
  progressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
  },
  progressFill: {
    height: '100%',
  },
  tileMore: {
    position: 'absolute',
    top: Spacing.one,
    right: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.half,
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  rowCopy: {
    flex: 1,
    gap: Spacing.half,
  },
});
