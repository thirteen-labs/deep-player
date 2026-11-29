import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useMotionEnabled } from '@/features/settings/hooks/use-motion';
import { useTheme } from '@/hooks/use-theme';
import { Spacing } from '@/constants/theme';

export interface SettingsResetDialogProps {
  visible: boolean;
  title?: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Reset operations require confirmation. */
export function SettingsResetDialog({
  visible,
  title = 'Reset settings?',
  message = 'This restores defaults. This cannot be undone.',
  confirmLabel = 'Reset',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}: SettingsResetDialogProps) {
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  return (
    <Modal
      transparent
      animationType={motionEnabled ? 'fade' : 'none'}
      visible={visible}
      onRequestClose={onCancel}>
      <View style={styles.backdrop} accessibilityViewIsModal>
        <View
          style={[styles.dialog, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <View accessible accessibilityRole="alert" accessibilityLabel={`${title}. ${message}`}>
            <ThemedText type="callout" accessibilityRole="header">
              {title}
            </ThemedText>
            <ThemedText type="bodySmall" themeColor="textSecondary">
              {message}
            </ThemedText>
          </View>
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={cancelLabel}
              onPress={onCancel}
              style={[styles.button, styles.cancel, { borderColor: theme.border }]}>
              <ThemedText type="label">{cancelLabel}</ThemedText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={confirmLabel}
              accessibilityHint={message}
              onPress={onConfirm}
              style={[styles.button, { backgroundColor: theme.tint }]}>
              <ThemedText type="label" themeColor="background">
                {confirmLabel}
              </ThemedText>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 16,
    borderWidth: 1,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: Spacing.two, marginTop: Spacing.two },
  button: { minHeight: 44, paddingHorizontal: Spacing.four, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  cancel: { borderWidth: 1 },
});
