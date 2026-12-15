import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { CheckCircleIcon } from '@solar-icons/react-native/linear/check-circle';
import { CloseIcon } from '@solar-icons/react-native/linear/close';
import { FilterIcon } from '@solar-icons/react-native/linear/filter';
import { HeartIcon } from '@solar-icons/react-native/linear/heart';
import { MenuDotsIcon } from '@solar-icons/react-native/linear/menu-dots';
import { MusicNoteIcon } from '@solar-icons/react-native/linear/music-note';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { TrackRow } from '@/components/track-row';
import { ThemedText } from '@/components/themed-text';
import {
  AppBottomSheet,
  AppButton,
  IconButton,
  MediaArtwork,
  MediaItemNotice,
  PressableScale,
  SectionCard,
  SelectionBadge,
  SongRowSkeleton,
} from '@/components/ui';
import { useListActionsStore } from '@/stores/list-actions-store';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { IconSize, Radius } from '@/constants/typography';
import { useDbStore, type Track } from '@/lib/db/store';
import { usePlayerStore } from '@/stores/player-store';
import { openTrackSheet } from '@/stores/track-sheet-store';

import {
  MediaFilterSheet,
  MediaListStatePanel,
  MediaListStateView,
  MediaListToolbar,
  MediaSelectionBar,
} from '@/features/media-lists/components';
import {
  useAdaptiveColumns,
  useLibraryQueryContext,
  useMediaFilter,
  useMediaLayout,
  useMediaListState,
  useMediaQuery,
  useMediaSelection,
  useMediaSort,
  useMissingMediaIds,
  useRemoveConfirmation,
} from '@/features/media-lists/hooks';
import type { MediaFilter } from '@/features/media-lists/types';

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
  /** Controlled search term, for a search field outside this list. */
  query?: string;
  onQueryChange?: (value: string) => void;
  /** Filters enforced by the enclosing list (for example Favorites). */
  lockedFilter?: MediaFilter;
  /** Register Select/Filter with the universal top bar instead of showing them in the card. */
  showTopBarActions?: boolean;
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
  query: controlledQuery,
  onQueryChange: onControlledQueryChange,
  lockedFilter,
  showTopBarActions = false,
}: TrackBrowserProps) {
  const resolvedListKey = listKey ?? `music:${title.toLowerCase().replace(/\s+/g, '-')}`;
  const { sort } = useMediaSort(resolvedListKey, 'music');
  const { layout: listLayout, preference } = useMediaLayout(resolvedListKey, 'music');
  const layout = controlledLayout ?? listLayout;
  const columns = useAdaptiveColumns(preference.columns);
  const { filter, setFilter, clearFilter } = useMediaFilter(resolvedListKey);
  const queryContext = useLibraryQueryContext();
  const theme = useTheme();

  const [localQuery, setLocalQuery] = useState('');
  // A caller may own the search term and show the only search field above the
  // list; such callers pass `showSearch={false}` so this row has no field.
  const query = controlledQuery ?? localQuery;
  const setQuery = onControlledQueryChange ?? setLocalQuery;
  const [sheetVersion, setSheetVersion] = useState(0);
  const filterSheetRef = useRef<ComponentRef<typeof AppBottomSheet>>(null);

  const effectiveFilter = useMemo<MediaFilter>(
    () => ({ ...filter, mediaTypes: ['music'], ...lockedFilter }),
    [filter, lockedFilter],
  );

  const { items: visibleTracks, total } = useMediaQuery(tracks, {
    search: query,
    filter: effectiveFilter,
    sort,
    context: queryContext,
  });

  const selection = useMediaSelection(visibleTracks);
  const missingIds = useMissingMediaIds(visibleTracks);
  const state = useMediaListState({
    isLoading,
    error,
    count: visibleTracks.length,
    search: query,
    permissionDenied,
    missingCount: missingIds.size,
  });
  const filterActive = Object.keys(filter).length > 0;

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

  const openFilters = useCallback(() => {
    setSheetVersion((value) => value + 1);
    filterSheetRef.current?.present();
  }, []);

  // The universal top bar owns the Select and Filter buttons. This list
  // registers its handlers so the top bar can drive them.
  useEffect(() => {
    if (!showTopBarActions) return;
    registerListActions({
      listKey: resolvedListKey,
      mediaType: 'music',
      selectionMode: selection.selectionMode,
      filterActive,
      onToggleSelection: selection.selectionMode
        ? selection.clear
        : () => selection.enterSelection(),
      onOpenFilters: openFilters,
    });
  }, [
    filterActive,
    openFilters,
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
      title={title}
      flush
      style={styles.fill}
      contentStyle={styles.fill}
      padding={Spacing.lg}
      gap={Spacing.half}
      action={
        showTopBarActions ? undefined : (
          <View style={styles.headerActions}>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={filterActive ? 'Edit filters' : 'Filter this list'}
              accessibilityState={{ selected: filterActive }}
              onPress={openFilters}
              style={[
                styles.filterButton,
                {
                  backgroundColor: filterActive ? theme.backgroundSelected : theme.backgroundElement,
                },
              ]}>
              <ThemedText type="label" themeColor={filterActive ? 'tint' : 'textSecondary'}>
                Filter
              </ThemedText>
            </PressableScale>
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
          error={error}
          filterActive={filterActive}
          query={query}
          onRetry={onRetry}
          onClearFilters={() => {
            setQuery('');
            clearFilter();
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
                  onPress={() => selection.handlePress(item.id, () => play(item))}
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
                  onPress={() => selection.handlePress(item.id, () => play(item))}
                  onLongPress={() => selection.handleLongPress(item.id)}
                  onMorePress={() => openTrackSheet(item)}
                  onFavorite={() => toggleFavorite(item.id)}
                  notice={missingIds.has(item.id) ? 'File unavailable' : undefined}
                />
              )
            }
            extraData={extraData}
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

      <AppBottomSheet
        ref={filterSheetRef}
        title={`Filter ${title.toLowerCase()}`}
        icon={FilterIcon}
        scrollable
        snapPoints={['85%']}>
        <MediaFilterSheet
          key={sheetVersion}
          initialFilter={filter}
          mediaType="music"
          availableMediaTypes={['music']}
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
          <MediaArtwork
            uri={track.artworkUri}
            size={72}
            radius={Radius.lg}
            fallbackIcon={MusicNoteIcon}
            style={styles.tileArtwork}
          />
          <ThemedText type="label" numberOfLines={2} style={styles.tileTitle}>
            {title}
          </ThemedText>
          {track.artist ? (
            <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
              {track.artist}
            </ThemedText>
          ) : null}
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
    padding: Spacing.xs,
    gap: Spacing.xs,
  },
  tileMain: {
    gap: Spacing.xs,
  },
  tileArtwork: {
    width: '100%',
    height: undefined,
    aspectRatio: 1,
    alignSelf: 'stretch',
  },
  tileTitle: {
    marginTop: Spacing.half,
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
});
