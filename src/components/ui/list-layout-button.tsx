import { Grid2x2Icon } from '@solar-icons/react-native/linear/grid-2x2';
import { ListIcon } from '@solar-icons/react-native/linear/list';

import { IconSize } from '@/constants/typography';
import { useLayoutStore } from '@/stores/layout-store';

import { IconButton } from './icon-button';

type ListLayoutButtonProps = {
  /** Current layout of the list this button controls. Defaults to the shared setting. */
  layout?: 'grid' | 'list';
  /** Called on press instead of writing the shared setting. */
  onToggle?: () => void;
};

/**
 * Top-bar action that switches library lists between rows and a grid.
 * The icon shows the layout the press will apply.
 */
export function ListLayoutButton({ layout, onToggle }: ListLayoutButtonProps) {
  const storedLayout = useLayoutStore((s) => s.listLayout);
  const setListLayout = useLayoutStore((s) => s.setListLayout);
  const activeLayout = layout ?? (storedLayout === 'grid' ? 'grid' : 'list');
  const isGrid = activeLayout === 'grid';

  return (
    <IconButton
      icon={isGrid ? ListIcon : Grid2x2Icon}
      accessibilityLabel={isGrid ? 'Show list' : 'Show grid'}
      size={36}
      iconSize={IconSize.smallAction}
      onPress={onToggle ?? (() => setListLayout(isGrid ? 'flex' : 'grid'))}
    />
  );
}
