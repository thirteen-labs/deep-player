import type { AccessibilityValue } from 'react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import {
  useLargeControls,
  useScreenReaderOptimized,
} from '@/features/settings/hooks/use-accessibility';
import { Spacing } from '@/constants/theme';

export interface SettingRowProps {
  title: string;
  description?: string;
  /** Right-aligned control or value. */
  value?: ReactNode;
  icon?: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  /** Capability/unavailable explanation. */
  disabledReason?: string;
  accessibilityLabel?: string;
  /** Selected option, slider value, etc., announced with the row. */
  accessibilityValue?: AccessibilityValue;
}

/** Standard settings item. */
export function SettingRow({
  title,
  description,
  value,
  icon,
  onPress,
  disabled,
  disabledReason,
  accessibilityLabel,
  accessibilityValue,
}: SettingRowProps) {
  const largeControls = useLargeControls();
  const screenReaderOptimized = useScreenReaderOptimized();
  const body = (
    <View style={styles.row}>
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <View style={styles.labels}>
        <ThemedText type="body">{title}</ThemedText>
        {description ? (
          <ThemedText type="footnote" themeColor="textSecondary">
            {description}
          </ThemedText>
        ) : null}
        {disabled && disabledReason ? (
          <ThemedText type="caption" themeColor="textSecondary">
            {disabledReason}
          </ThemedText>
        ) : null}
      </View>
      {value ? <View style={styles.value}>{value}</View> : null}
    </View>
  );

  if (!onPress) {
    return <View style={[styles.container, largeControls && styles.largeControls]}>{body}</View>;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={
        screenReaderOptimized ? description ?? disabledReason ?? undefined : undefined
      }
      accessibilityValue={accessibilityValue}
      importantForAccessibility={screenReaderOptimized ? 'yes' : 'auto'}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.container,
        largeControls && styles.largeControls,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { minHeight: 48, paddingVertical: Spacing.two, paddingHorizontal: Spacing.three },
  largeControls: { paddingVertical: Spacing.three, minHeight: 56 },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.45 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  icon: { width: 20, alignItems: 'center' },
  labels: { flex: 1, gap: 2 },
  value: { marginLeft: Spacing.two },
});
