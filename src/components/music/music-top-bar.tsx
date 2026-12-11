import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';

import { MusicSortButton } from './music-sort-button';
import { MusicTabs, type MusicSection } from './music-tabs';

type MusicTopBarProps = {
  value: MusicSection;
  onValueChange: (section: MusicSection) => void;
  /** Per-list key so each Music section remembers its own sort. */
  listKey?: string;
};

/** Music tab header: section tabs with a sort button that opens the bottom sheet. */
export function MusicTopBar({ value, onValueChange, listKey }: MusicTopBarProps) {
  return (
    <View style={styles.container}>
      <View style={styles.tabs}>
        <MusicTabs value={value} onValueChange={onValueChange} />
      </View>
      <MusicSortButton listKey={listKey} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  tabs: {
    flex: 1,
  },
});
