import { FlashList } from '@shopify/flash-list';
import { HeartIcon } from '@solar-icons/react-native/linear/heart';
import { PlayIcon } from '@solar-icons/react-native/linear/play';
import { VideoLibraryIcon } from '@solar-icons/react-native/linear/video-library';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { IconButton, MediaArtwork, VideoCard } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { IconSize } from '@/constants/typography';
import { useAdaptiveColumns } from '@/features/media-lists/hooks';
import { videoSubtitle } from '@/features/media-lists/services';
import { useLayoutStore } from '@/stores/layout-store';
import { formatDurationMs } from '@/utils/format';
import type { Track } from '@/lib/db/schema';

type VideoListProps = {
  videos: Track[];
  positions: Record<string, number>;
  onPress: (track: Track) => void;
  onFavorite?: (track: Track) => void;
  /** Override the global Appearance layout with a per-list preference. */
  layout?: 'grid' | 'list';
  /**
   * Renders plain rows instead of a FlashList. Use this inside an outer
   * ScrollView, where a nested virtualized list cannot virtualize.
   */
  embedded?: boolean;
};

/**
 * Shared video list used by the Videos tab and video folders. Grid mode uses
 * the cinematic 16:9 VideoCard (new-design.md §8.3); list mode keeps compact
 * rows with play and favorite actions.
 */
export function VideoList({
  videos,
  positions,
  onPress,
  onFavorite,
  layout,
  embedded = false,
}: VideoListProps) {
  const globalLayout = useLayoutStore((s) => s.listLayout);
  const isGrid = (layout ?? globalLayout) === 'grid';
  const columns = useAdaptiveColumns(2);

  const renderGridCard = (item: Track) => (
    <VideoCard
      title={item.title || item.uri}
      thumbnailUri={item.artworkUri}
      durationLabel={formatDurationMs(item.durationMs) || undefined}
      metaLabel={videoSubtitle(item, positions[item.id] ?? 0, [], false)}
      showPlayIndicator={(positions[item.id] ?? 0) > 0}
      favorite={item.favorite}
      onFavorite={onFavorite ? () => onFavorite(item) : undefined}
      onPress={() => onPress(item)}
    />
  );

  const renderListRow = (item: Track) => (
    <VideoRow
      track={item}
      position={positions[item.id] ?? 0}
      onPress={() => onPress(item)}
      onFavorite={onFavorite ? () => onFavorite(item) : undefined}
    />
  );

  if (embedded) {
    if (isGrid) {
      return (
        <View style={styles.gridRow}>
          {videos.map((item) => (
            <View key={item.id} style={[styles.gridItem, { width: `${100 / columns}%` }]}>
              {renderGridCard(item)}
            </View>
          ))}
        </View>
      );
    }
    return (
      <View>
        {videos.map((item) => (
          <View key={item.id}>{renderListRow(item)}</View>
        ))}
      </View>
    );
  }

  if (isGrid) {
    return (
      <FlashList
        data={videos}
        keyExtractor={(item) => item.id}
        numColumns={columns}
        contentContainerStyle={styles.gridContent}
        renderItem={({ item }) => <View style={styles.gridItem}>{renderGridCard(item)}</View>}
      />
    );
  }

  return (
    <FlashList
      data={videos}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => renderListRow(item)}
    />
  );
}

/** Rows only re-render when their own track, position or handlers change. */
const VideoRow = memo(function VideoRow({
  track,
  position,
  onPress,
  onFavorite,
}: {
  track: Track;
  position: number;
  onPress: () => void;
  onFavorite?: () => void;
}) {
  const subtitle = videoSubtitle(track, position);
  const displayTitle = track.title?.trim() || track.uri.split('/').pop() || track.uri;

  return (
    <View style={styles.row}>
      <Pressable
        style={styles.content}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Play ${displayTitle}`}>
        <MediaArtwork uri={track.artworkUri} size={44} radius={10} fallbackIcon={VideoLibraryIcon} />
        <View style={styles.copy}>
          <ThemedText type="label" numberOfLines={1}>
            {displayTitle}
          </ThemedText>
          <ThemedText type="bodySmall" themeColor="textSecondary" numberOfLines={1}>
            {subtitle}
          </ThemedText>
        </View>
      </Pressable>
      <IconButton
        icon={PlayIcon}
        accessibilityLabel={`Play ${displayTitle}`}
        size={44}
        iconSize={IconSize.md}
        variant="plain"
        onPress={onPress}
      />
      {onFavorite ? (
        <IconButton
          icon={HeartIcon}
          accessibilityLabel={`Favorite ${displayTitle}`}
          size={44}
          iconSize={IconSize.action}
          variant="plain"
          active={track.favorite}
          onPress={onFavorite}
        />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  gridRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridContent: {
    paddingHorizontal: Spacing.one,
    paddingBottom: Spacing.two,
  },
  gridItem: {
    flex: 1,
    minWidth: 0,
    padding: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.half,
    marginBottom: Spacing.two,
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minWidth: 0,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.half,
  },
});
