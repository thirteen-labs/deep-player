import { useCallback } from 'react';
import { Alert } from 'react-native';

import { deleteConfirmationMessage } from '../services';
import type { MediaItem } from '../types';

/**
 * Opens the shared "remove from library" dialog and runs `onRemove` only after
 * the user confirms. Library entries go away; files stay on the device.
 */
export function useRemoveConfirmation(
  onRemove: (items: MediaItem[]) => void | Promise<void>,
): (items: MediaItem[]) => void {
  return useCallback(
    (items: MediaItem[]) => {
      if (items.length === 0) return;
      Alert.alert('Remove from library?', deleteConfirmationMessage(items), [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => void onRemove(items) },
      ]);
    },
    [onRemove],
  );
}
