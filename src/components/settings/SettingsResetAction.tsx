import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useSettingsStore } from '@/features/settings/store/settings.store';
import type { SettingsSection } from '@/features/settings/types/settings.types';

import { SettingsResetDialog } from './SettingsResetDialog';

export interface SettingsResetActionProps {
  title: string;
  /** Section reset by the confirmation dialog. Ignored when `onReset` is supplied. */
  section?: SettingsSection;
  /** Overrides the default category reset (used by global reset surfaces). */
  onReset?: () => void;
  label?: string;
  confirmLabel?: string;
  message?: string;
}

const CATEGORY_RESET_MESSAGE =
  'This restores the default values for this category. Media files are not deleted.';

/** Reset trigger plus its confirmation dialog, shared by all settings headers. */
export function SettingsResetAction({
  title,
  section,
  onReset,
  label = 'Reset',
  confirmLabel,
  message = CATEGORY_RESET_MESSAGE,
}: SettingsResetActionProps) {
  const resetCategory = useSettingsStore((s) => s.resetCategory);
  const [visible, setVisible] = useState(false);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} ${title}`}
        onPress={() => setVisible(true)}
        style={styles.button}>
        <ThemedText type="bodySmall" themeColor="tint">
          {label}
        </ThemedText>
      </Pressable>
      <SettingsResetDialog
        visible={visible}
        title={`Reset ${title}?`}
        message={message}
        confirmLabel={confirmLabel}
        onCancel={() => setVisible(false)}
        onConfirm={() => {
          if (onReset) onReset();
          else if (section) resetCategory(section);
          setVisible(false);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
});
