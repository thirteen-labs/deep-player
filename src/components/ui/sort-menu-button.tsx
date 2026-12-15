import type { AppIcon } from './themed-icon';

import { IconSize } from '@/constants/typography';
import { useSortSheetStore, type SortSheetKind } from '@/stores/sort-sheet-store';

import { IconButton } from './icon-button';

type SortMenuButtonProps = {
  accessibilityLabel: string;
  icon: AppIcon;
  kind: Extract<SortSheetKind, 'universal' | 'smart'>;
};

/** Icon-only trigger that opens the root-level sort sheet. The words live on the accessibility label. */
export function SortMenuButton({ accessibilityLabel, icon, kind }: SortMenuButtonProps) {
  const openSheet = useSortSheetStore((s) => s.openSheet);

  return (
    <IconButton
      icon={icon}
      accessibilityLabel={accessibilityLabel}
      size={36}
      iconSize={IconSize.smallAction}
      onPress={() => openSheet(kind)}
    />
  );
}
