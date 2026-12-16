import { SortVerticalIcon as SortIcon } from '@solar-icons/react-native/linear/sort-vertical';

import { IconButton } from '@/components/ui/icon-button';
import { IconSize } from '@/constants/typography';
import { useSortSheetStore } from '@/stores/sort-sheet-store';

type MusicSortButtonProps = {
  /** Per-list key used to remember the sort choice for that Music section. */
  listKey?: string;
};

/**
 * Sort action in the Music top bar. The choices live in the root-level bottom
 * sheet (kind `music`), scoped to this section's list key.
 */
export function MusicSortButton({ listKey = 'music:songs' }: MusicSortButtonProps) {
  const openSheet = useSortSheetStore((s) => s.openSheet);

  return (
    <IconButton
      icon={SortIcon}
      accessibilityLabel="Sort music"
      size={36}
      iconSize={IconSize.smallAction}
      onPress={() => openSheet('music', listKey)}
    />
  );
}
