import { CheckCircleIcon } from '@solar-icons/react-native/linear/check-circle';
import { CloseIcon } from '@solar-icons/react-native/linear/close';
import { FilterIcon } from '@solar-icons/react-native/linear/filter';
import { StyleSheet, View } from 'react-native';

import { IconSize } from '@/constants/typography';
import { Spacing } from '@/constants/theme';
import { useListActionsStore } from '@/stores/list-actions-store';

import { IconButton } from './icon-button';

/**
 * Select and Filter buttons for the universal top bar. They mirror the
 * actions registered by the active list (Music / Videos), so there is one
 * pair of buttons and no duplicate row inside the list card.
 */
export function LibraryListActionButtons() {
  const listKey = useListActionsStore((s) => s.listKey);
  const selectionMode = useListActionsStore((s) =>
    s.listKey ? s.selectionMode : false,
  );
  const filterActive = useListActionsStore((s) =>
    s.listKey ? s.filterActive : false,
  );
  const onToggleSelection = useListActionsStore((s) =>
    s.listKey ? s.onToggleSelection : undefined,
  );
  const onOpenFilters = useListActionsStore((s) =>
    s.listKey ? s.onOpenFilters : undefined,
  );

  if (!listKey || !onToggleSelection || !onOpenFilters) return null;

  return (
    <View style={styles.container}>
      <IconButton
        icon={FilterIcon}
        accessibilityLabel={filterActive ? 'Edit filters' : 'Filter this list'}
        active={filterActive}
        size={36}
        iconSize={IconSize.smallAction}
        onPress={onOpenFilters}
      />
      <IconButton
        icon={selectionMode ? CloseIcon : CheckCircleIcon}
        accessibilityLabel={selectionMode ? 'Cancel selection' : 'Select items'}
        active={selectionMode}
        size={36}
        iconSize={IconSize.smallAction}
        onPress={onToggleSelection}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
});
