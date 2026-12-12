import { AddIcon } from '@solar-icons/react-native/linear/add';
import { CheckCircleIcon } from '@solar-icons/react-native/linear/check-circle';
import { CloseIcon } from '@solar-icons/react-native/linear/close';
import { PlayIcon } from '@solar-icons/react-native/linear/play';
import { SkipNextIcon } from '@solar-icons/react-native/linear/skip-next';
import { TrashBin2Icon } from '@solar-icons/react-native/linear/trash-bin-2';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppButton } from '@/components/ui';
import { Spacing } from '@/constants/theme';

type MediaSelectionBarProps = {
  count: number;
  allSelected: boolean;
  onSelectAll: () => void;
  onClear: () => void;
  onPlay: () => void;
  /** Override when playback acts on only one of the selected items. */
  playLabel?: string;
  onPlayNext?: () => void;
  onQueue?: () => void;
  onDelete: () => void;
};

/** Shared multi-select action bar; callbacks stay in the list adapter. */
export function MediaSelectionBar({
  count,
  allSelected,
  onSelectAll,
  onClear,
  onPlay,
  playLabel = 'Play',
  onPlayNext,
  onQueue,
  onDelete,
}: MediaSelectionBarProps) {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <ThemedText type="label" themeColor="textSecondary">
          {count} selected
        </ThemedText>
        <AppButton
          label={allSelected ? 'Clear all' : 'Select all'}
          icon={allSelected ? CloseIcon : CheckCircleIcon}
          variant="ghost"
          size="small"
          onPress={allSelected ? onClear : onSelectAll}
        />
      </View>
      <View style={styles.actions}>
        <AppButton
          label={playLabel}
          icon={PlayIcon}
          variant="ghost"
          size="small"
          disabled={count === 0}
          onPress={onPlay}
        />
        {onPlayNext ? (
          <AppButton
            label="Play next"
            icon={SkipNextIcon}
            variant="ghost"
            size="small"
            disabled={count === 0}
            onPress={onPlayNext}
          />
        ) : null}
        {onQueue ? (
          <AppButton
            label="Queue"
            icon={AddIcon}
            variant="ghost"
            size="small"
            disabled={count === 0}
            onPress={onQueue}
          />
        ) : null}
        <AppButton
          label="Delete"
          icon={TrashBin2Icon}
          variant="ghost"
          size="small"
          disabled={count === 0}
          onPress={onDelete}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
    paddingVertical: Spacing.one,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
});
