import { CheckCircleIcon } from '@solar-icons/react-native/linear/check-circle';
import { CloseIcon } from '@solar-icons/react-native/linear/close';
import { StyleSheet, View } from 'react-native';

import { IconSize } from '@/constants/typography';
import { Spacing } from '@/constants/theme';
import { useListActionsStore } from '@/stores/list-actions-store';

import { IconButton } from './icon-button';

/**
 * Select button for the universal top bar. It mirrors the action registered by
 * the active list (Music / Videos).
 */
export function LibraryListActionButtons() {
  const listKey = useListActionsStore((s) => s.listKey);
  const selectionMode = useListActionsStore((s) =>
    s.listKey ? s.selectionMode : false,
  );
  const onToggleSelection = useListActionsStore((s) =>
    s.listKey ? s.onToggleSelection : undefined,
  );

  if (!listKey || !onToggleSelection) return null;

  return (
    <View style={styles.container}>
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