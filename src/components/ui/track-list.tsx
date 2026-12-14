import { FlashList } from '@shopify/flash-list';
import { MusicNoteIcon } from '@solar-icons/react-native/linear/music-note';
import { StyleSheet } from 'react-native';

import type { Track } from '@/lib/db/schema';

import { EmptyState } from './empty-state';
import { LoadingState } from './loading-state';
import { TrackRow } from './track-row';

type TrackListProps = {
  tracks: Track[];
  activeTrackId?: string | null;
  selectedIds?: Set<string>;
  selectionMode?: boolean;
  onSelect: (track: Track, index: number) => void;
  onLongPress?: (track: Track, index: number) => void;
  onMorePress?: (track: Track, index: number) => void;
  isLoading?: boolean;
  emptyMessage?: string;
  emptyDescription?: string;
};

/**
 * Virtualized list of tracks; handles loading and empty states. The list owns
 * scrolling, so hosts must render it in a non-scrolling screen.
 */
export function TrackList({
  tracks,
  activeTrackId,
  selectedIds,
  selectionMode = false,
  onSelect,
  onLongPress,
  onMorePress,
  isLoading = false,
  emptyMessage = 'No tracks in your library yet.',
  emptyDescription = 'Scan the media library in Settings to import tracks from your device.',
}: TrackListProps) {
  if (isLoading) return <LoadingState message="Loading tracks…" variant="block" />;

  if (tracks.length === 0) {
    return (
      <EmptyState
        icon={MusicNoteIcon}
        message={emptyMessage}
        description={emptyDescription}
      />
    );
  }

  return (
    <FlashList
      style={styles.list}
      data={tracks}
      keyExtractor={(item) => item.id}
      renderItem={({ item, index }) => (
        <TrackRow
          track={item}
          index={index}
          active={item.id === activeTrackId}
          selected={selectedIds?.has(item.id)}
          selectionMode={selectionMode}
          onPress={() => onSelect(item, index)}
          onLongPress={onLongPress ? () => onLongPress(item, index) : undefined}
          onMorePress={onMorePress ? () => onMorePress(item, index) : undefined}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
    minHeight: 0,
  },
});
