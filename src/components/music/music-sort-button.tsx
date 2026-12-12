import { SortIcon } from '@solar-icons/react-native/linear/sort';
import { StyleSheet, View } from 'react-native';

import { IconButton } from '@/components/ui/icon-button';
import { Spacing } from '@/constants/theme';
import { IconSize } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';
import { useSortSheetStore } from '@/stores/sort-sheet-store';

type MusicSortButtonProps = {
  /** Per-list key used to remember the sort choice for that Music section. */
  listKey?: string;
};

/**
 * Icon-only trigger beside the Music tabs. The sort choices live in the
 * root-level bottom sheet (kind `music`), scoped to this section's list key.
 */
export function MusicSortButton({ listKey = 'music:songs' }: MusicSortButtonProps) {
  const theme = useTheme();
  const openSheet = useSortSheetStore((s) => s.openSheet);

  return (
    <View
      style={[
        styles.wrap,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
      ]}>
      <IconButton
        icon={SortIcon}
        accessibilityLabel="Sort music"
        size={44}
        iconSize={IconSize.action}
        onPress={() => openSheet('music', listKey)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: 52,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: Spacing.xs,
  },
});
