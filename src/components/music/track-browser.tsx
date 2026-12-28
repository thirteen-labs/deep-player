import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { CheckCircleIcon } from '@solar-icons/react-native/linear/check-circle';
import { CloseIcon } from '@solar-icons/react-native/linear/close';

import { HeartIcon } from '@solar-icons/react-native/linear/heart';
import { MenuDotsIcon } from '@solar-icons/react-native/linear/menu-dots';
import { MusicNoteIcon } from '@solar-icons/react-native/linear/music-note';
import { memo, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { TrackRow } from '@/components/track-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedIcon } from '@/components/ui/themed-icon';
import {
  AppButton,
  IconButton,
  MediaItemNotice,
  PressableScale,
  SectionCard,
  SelectionBadge,
  SongRowSkeleton,
} from '@/components/ui';
import { useListActionsStore } from '@/stores/list-actions-store';
import { Spacing } from '@/constants/theme';
import { IconSize, Radius } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';
import { useDbStore, type Track } from '@/lib/db/store';
import { usePlayerStore } from '@/stores/player-store';
import { openTrackSheet } from '@/stores/track-sheet-store';

import {
  MediaListStatePanel,
  MediaListStateView,
  MediaListToolbar,
  MediaSelectionBar,
} from '@/features/media-lists/components';
import {
  useAdaptiveColumns,
  useLibraryQueryContext,
  useMediaLayout,
  useMediaListState,
  useMediaQuery,
  useMediaSelection,
  useMediaSort,
  useMissingMediaIds,
  usePagedMedia,
  useRemoveConfirmation,
} from '@/features/media-lists/hooks';
import type { MediaFilter } from '@/features/media-lists/types';

const EMPTY_TRACKS: Track[] = [];

type TrackBrowserProps = {
  title: string;
  tracks: Track[];
  isLoading?: boolean;
  error?: string | null;
  permissionDenied?: boolean;
  /** Re-runs the library load after an error. */
  onRetry?: () => void;
  /** Stable key used to remember this list's sort, filter and layout. */
  listKey?: string;
  /** Controlled layout; the top-bar switch drives it when provided. */
  layout?: 'grid' | 'list';
  onLayoutChange?: (layout: 'grid' | 'list') => void;
  showSearch?: boolean;
  /** Hide the section title below an external search bar. */
  showTitle?: boolean;
  /** Controlled search term, for a search field outside this list. */
  query?: string;
  onQueryChange?: (value: string) => void;
  /** Filters enforced by the enclosing list (for example Favorites). */
  lockedFilter?: MediaFilter;
  /** Register Select/Filter with the universal top bar instead of showing them in the card. */
  showTopBarActions?: boolean;
  /** Read this list in pages from SQLite instead of holding the full snapshot. */
  paged?: boolean;
};

/** Compact Music list backed by the shared media-list query engine. */
export function TrackBrowser({
  title,
  tracks,
  isLoading = false,
  error,
  permissionDenied = false,
  onRetry,
  listKey,
  layout: controlledLayout,
  onLayoutChange,
  showSearch = true,
  showTitle = true,
  query: controlledQuery,
  onQueryChange: onControlledQueryChange,
  lockedFilter,
  showTopBarActions = false,
  paged = false,
}: TrackBrowserProps) {
  const resolvedListKey = listKey ?? `music:${title.toLowerCase().replace(/\s+/g, '-')}`;
  const { sort } = useMediaSort(resolvedListKey, 'music');
  const { layout: listLayout, preference } = useMediaLayout(resolvedListKey, 'music');
  const layout = controlledLayout ?? listLayout;
  const columns = useAdaptiveColumns(preference.columns);
  const queryContext = useLibraryQueryContext();

  const [localQuery, setLocalQuery] = useState('');
  // A caller may own the search term and show the only search field above the
  // list; such callers pass `showSearch={false}` so this row has no field.
  const query = controlledQuery ?? localQuery;
  const setQuery = onControlledQueryChange ?? setLocalQuery;

  const effectiveFilter = useMemo<MediaFilter>(
    () => ({ mediaTypes: ['music'], ...lockedFilter }),
    [lockedFilter],
  );

  const inMemory = useMediaQuery(paged ? EMPTY_TRACKS : tracks, {
    search: query,
    filter: effectiveFilter,
    sort,
    context: queryContext,
  });
  const pagedState = usePagedMedia({
    mediaType: 'music',
    sort,
    filter: effectiveFilter,
    search: query,
    enabled: paged,
  });
  const visibleTracks = paged ? pagedState.items : inMemory.items;
  const total = paged ? pagedState.total : inMemory.total;

  const selection = useMediaSelection(visibleTracks);
  const missingIds = useMissingMediaIds(visibleTracks);
  // Paged lists gate only on their own DB query so first paint does not wait
  // for the full-library snapshot used by non-paged screens.
  const listLoading = paged ? pagedState.status === 'notReady' : isLoading;
  const pagedInitialError = paged && pagedState.status === 'error' && pagedState.items.length === 0;
  const listError = pagedInitialError ? pagedState.error ?? error ?? null : error ?? null;
  const handleRetry = paged
    ? () => {
        pagedState.refresh();
        onRetry?.();
      }
    : onRetry;
  const state = useMediaListState({
    isLoading: listLoading,
    error: listError,
    count: visibleTracks.length,
    search: query,
    permissionDenied,
    missingCount: missingIds.size,
  });
  const filterActive = false;

  const play = usePlayerStore((s) => s.play);
  const playNext = usePlayerStore((s) => s.playNext);
  const addToQueue = usePlayerStore((s) => s.addToQueue);
  const setQueue = usePlayerStore((s) => s.setQueue);
  const activeTrackId = usePlayerStore((s) => s.track?.id);
  const registerListActions = useListActionsStore((s) => s.register);
  const unregisterListActions = useListActionsStore((s) => s.unregister);
  // A stable object stops FlashList from re-rendering every row on each parent render.
  const extraData = useMemo(
    () => ({
      selectedIds: selection.selectedIds,
      selectionMode: selection.selectionMode,
      activeTrackId,
      layout,
      missingIds,
    }),
    [selection.selectedIds, selection.selectionMode, activeTrackId, layout, missingIds],
  );
  const deleteTracks = useDbStore((s) => s.deleteTracks);
  const toggleFavorite = useDbStore((s) => s.toggleFavorite);

  /** Tapping a row makes the visible list the queue, starting at that row. */
  const playFromList = (track: Track, index: number) => {
    setQueue(visibleTracks, index);
    play(track);
  };

  const playSelected = () => {
    const [first, ...rest] = selection.selectedItems;
    if (!first) return;
    setQueue([first, ...rest], 0);
    play(first);
    selection.clear();
  };

  const queueSelected = (mode: 'next' | 'queue') => {
    selection.selectedItems.forEach((track) => (mode === 'next' ? playNext(track) : addToQueue(track)));
    selection.clear();
  };

  const confirmDelete = useRemoveConfirmation(async (items) => {
    await deleteTracks(items.map((item) => item.id));
    selection.clear();
  });

  // The universal top bar owns the Select and Filter buttons. This list
  // registers its handlers so the top bar can drive them.
  useEffect(() => {
    if (!showTopBarActions) return;
    registerListActions({
      listKey: resolvedListKey,
      mediaType: 'music',
      selectionMode: selection.selectionMode,
      onToggleSelection: selection.selectionMode
        ? selection.clear
        : () => selection.enterSelection(),
    });
  }, [
    filterActive,
    registerListActions,
    resolvedListKey,
    selection,
    showTopBarActions,
  ]);

  useEffect(() => {
    if (!showTopBarActions) return;
    return () => unregisterListActions(resolvedListKey);
  }, [resolvedListKey, showTopBarActions, unregisterListActions]);

  return (
    <SectionCard
      title={showTitle ? title : undefined}
      flush
      style={styles.fill}
      contentStyle={styles.fill}
      padding={Spacing.lg}
      gap={Spacing.half}
      action={
        showTopBarActions ? undefined : (
          <View style={styles.headerActions}>
            <AppButton
              label={selection.selectionMode ? 'Cancel' : 'Select'}
              icon={selection.selectionMode ? CloseIcon : CheckCircleIcon}
              variant="ghost"
              size="small"
              onPress={selection.selectionMode ? selection.clear : () => selection.enterSelection()}
            />
          </View>
        )
      }>
      {showSearch ? (
        <MediaListToolbar
          query={query}
          onQueryChange={setQuery}
          showSearch={showSearch}
          placeholder={`Search ${title.toLowerCase()}…`}
          onSearchAll={() => router.push(`/search?q=${encodeURIComponent(query)}`)}
          filterActive={filterActive}
          resultCount={state ? undefined : total}
        />
      ) : null}

      {selection.selectionMode ? (
        <MediaSelectionBar
          count={selection.count}
          allSelected={selection.count >= visibleTracks.length && visibleTracks.length > 0}
          onSelectAll={selection.selectAll}
          onClear={selection.clear}
          onPlay={playSelected}
          onPlayNext={() => queueSelected('next')}
          onQueue={() => queueSelected('queue')}
          onDelete={() => confirmDelete(selection.selectedItems)}
        />
      ) : null}

      {state === 'loading' ? (
        <View style={styles.list} accessibilityLabel="Loading songs" accessible>
          {Array.from({ length: 8 }, (_, index) => (
            <SongRowSkeleton key={index} />
          ))}
        </View>
      ) : state ? (
        <MediaListStatePanel
          kind={state}
          title={title}
          error={listError}
          filterActive={filterActive}
          query={query}
          onRetry={handleRetry}
          onClearFilters={() => {
            setQuery('');
          }}
        />
      ) : (
        <View style={styles.list}>
          <FlashList
            key={`tracks-${layout}-${layout === 'grid' ? columns : 1}`}
            data={visibleTracks}
            keyExtractor={(item) => item.id}
            numColumns={layout === 'grid' ? columns : 1}
            renderItem={({ item, index }) =>
              layout === 'grid' ? (
                <TrackTile
                  track={item}
                  selected={selection.selectedIds.has(item.id)}
                  selectionMode={selection.selectionMode}
                  onPress={() => selection.handlePress(item.id, () => playFromList(item, index))}
                  onLongPress={() => selection.handleLongPress(item.id)}
                  onMorePress={() => openTrackSheet(item)}
                  onFavorite={() => toggleFavorite(item.id)}
                  notice={missingIds.has(item.id) ? 'File unavailable' : undefined}
                />
              ) : (
                <TrackRow
                  track={item}
                  index={index}
                  active={activeTrackId === item.id}
                  selected={selection.selectedIds.has(item.id)}
                  selectionMode={selection.selectionMode}
                  onPress={() => selection.handlePress(item.id, () => playFromList(item, index))}
                  onLongPress={() => selection.handleLongPress(item.id)}
                  onMorePress={() => openTrackSheet(item)}
                  onFavorite={() => toggleFavorite(item.id)}
                  notice={missingIds.has(item.id) ? 'File unavailable' : undefined}
                />
              )
            }
            extraData={extraData}
            onEndReached={paged ? pagedState.loadMore : undefined}
            onEndReachedThreshold={0.5}
            ListFooterComponent={
              paged && visibleTracks.length > 0
                ? pagedState.status === 'error' ? (
                    <AppButton
                      label="Retry loading more"
                      variant="secondary"
                      size="small"
                      onPress={pagedState.loadMore}
                      style={styles.loadingMoreButton}
                    />
                  ) : pagedState.isLoadingPage ? (
                    <ThemedText style={styles.loadingMore}>Loading more…</ThemedText>
                  ) : null
                : null
            }
            ListEmptyComponent={
              <MediaListStateView
                kind="empty"
                icon={MusicNoteIcon}
                message={`No ${title.toLowerCase()} yet.`}
              />
            }
          />
        </View>
      )}

    </SectionCard>
  );
}

/** Square music tile used when the list is in grid mode. */
const TrackTile = memo(function TrackTile({
  track,
  selected,
  selectionMode,
  onPress,
  onLongPress,
  onMorePress,
  onFavorite,
  notice,
}: {
  track: Track;
  selected: boolean;
  selectionMode: boolean;
  onPress: () => void;
  onLongPress: () => void;
  onMorePress: () => void;
  onFavorite: () => void;
  notice?: string;
}) {
  const title = track.title || track.uri;
  const theme = useTheme();
  const hideSensitive = false;
  const visibleUri = hideSensitive ? null : track.artworkUri;
  const [imageState, setImageState] = useState({ uri: visibleUri, failed: false });
  if (imageState.uri !== visibleUri) setImageState({ uri: visibleUri, failed: false });
  const showImage = Boolean(visibleUri) && !imageState.failed;

  return (
    <View style={styles.gridCell}>
      <View style={styles.tile}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`${selectionMode ? 'Select' : 'Play'} ${title}`}
          accessibilityState={{ selected: selectionMode ? selected : false }}
          accessibilityActions={[{ name: 'longpress' }]}
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === 'longpress') onLongPress();
          }}
          onPress={onPress}
          onLongPress={onLongPress}
          style={styles.tileMain}>
          {showImage ? (
            <Image
              source={{ uri: visibleUri ?? undefined }}
              onError={() => setImageState((state) => ({ ...state, failed: true }))}
              style={styles.tileBackground}
              contentFit="cover"
              recyclingKey={visibleUri}
              cachePolicy="memory-disk"
              accessible={false}
            />
          ) : (
            <View style={[styles.tileBackground, styles.tileFallback, { backgroundColor: theme.surfaceSecondary }]}>
              <ThemedIcon icon={MusicNoteIcon} size={48} color="textSecondary" />
            </View>
          )}
          <View style={styles.tileOverlay} pointerEvents="none" />
          <BlurView intensity={40} tint={theme.blurTint} style={styles.tileTextBlur}>
            <ThemedText type="label" numberOfLines={2} style={styles.tileTitle}>
              {title}
            </ThemedText>
            {track.artist ? (
              <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                {track.artist}
              </ThemedText>
            ) : null}
          </BlurView>
          {notice ? <MediaItemNotice label={notice} /> : null}
        </PressableScale>

        {selectionMode ? <SelectionBadge selected={selected} overlay /> : null}
        {!selectionMode ? (
          <IconButton
            icon={HeartIcon}
            accessibilityLabel={`Favorite ${title}`}
            size={44}
            iconSize={IconSize.md}
            variant="plain"
            active={track.favorite}
            style={styles.tileFavorite}
            onPress={onFavorite}
          />
        ) : null}
        {!selectionMode ? (
          <IconButton
            icon={MenuDotsIcon}
            accessibilityLabel={`More options for ${title}`}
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
});

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    minHeight: 0,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  filterButton: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: 999,
    borderCurve: 'continuous',
  },
  list: {
    flex: 1,
    minHeight: 0,
  },
  gridCell: {
    flex: 1,
    minWidth: 0,
    padding: Spacing.xs,
    position: 'relative',
  },
  tile: {
    borderRadius: Radius.md,
    overflow: 'hidden',
    aspectRatio: 1,
  },
  tileMain: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  tileBackground: {
    ...StyleSheet.absoluteFill,
  },
  tileFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  tileTextBlur: {
    width: '100%',
    paddingHorizontal: Spacing.sm,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.two,
  },
  tileTitle: {
    marginTop: 0,
  },
  tileMore: {
    position: 'absolute',
    top: Spacing.xs,
    right: Spacing.xs,
  },
  tileFavorite: {
    position: 'absolute',
    top: Spacing.xs,
    left: Spacing.xs,
  },
  loadingMore: {
    textAlign: 'center',
    paddingVertical: Spacing.md,
  },
  loadingMoreButton: {
    marginVertical: Spacing.md,
  },
});
