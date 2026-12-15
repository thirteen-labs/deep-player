import type { AppIcon } from './themed-icon';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { IconSize } from '@/constants/typography';
import { useFontScale } from '@/stores/font-size-store';

import { PressableScale } from './pressable-scale';
import { ThemedIcon } from './themed-icon';

type InfoRowProps = {
  label: string;
  value?: ReactNode;
  subtitle?: string;
  /** Optional artwork/thumbnail rendered before the label. */
  leading?: ReactNode;
  icon?: AppIcon;
  iconSize?: number;
  onPress?: () => void;
  onLongPress?: () => void;
  valueColor?: 'text' | 'textSecondary' | 'tint' | 'accent';
  style?: StyleProp<ViewStyle>;
};

/** Left label (+ optional subtitle) with a right-aligned value; optional press target. */
export function InfoRow({
  label,
  value,
  subtitle,
  leading,
  icon,
  iconSize = IconSize.md,
  onPress,
  onLongPress,
  valueColor = 'text',
  style,
}: InfoRowProps) {
  const fontScale = useFontScale();
  const lines = fontScale === 'large' || fontScale === 'xlarge' ? 2 : 1;
  const content = (
    <>
      {leading ? <View style={styles.leading}>{leading}</View> : null}
      <View style={styles.copy}>
        <View style={styles.labelLine}>
          {icon ? <ThemedIcon icon={icon} size={iconSize} color="textSecondary" /> : null}
          <ThemedText type="body" numberOfLines={lines} style={styles.labelText}>
            {label}
          </ThemedText>
        </View>
        {subtitle ? (
          <ThemedText type="bodySmall" themeColor="textSecondary" numberOfLines={lines}>
            {subtitle}
          </ThemedText>
        ) : null}
      </View>
      {value != null ? (
        <View style={styles.value}>
          {typeof value === 'string' || typeof value === 'number' ? (
            <ThemedText type="body" themeColor={valueColor} numberOfLines={lines} selectable>
              {String(value)}
            </ThemedText>
          ) : (
            value
          )}
        </View>
      ) : null}
    </>
  );

  const rowStyle = [styles.row, style];

  return onPress ? (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityActions={onLongPress ? [{ name: 'longpress' }] : undefined}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'longpress') onLongPress?.();
      }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={rowStyle}>
      {content}
    </PressableScale>
  ) : (
    <View style={rowStyle}>{content}</View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.base,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.half,
    marginBottom: Spacing.xs,
    borderRadius: Spacing.sm,
    borderCurve: 'continuous',
  },
  leading: {
    flexShrink: 0,
  },
  copy: {
    flexShrink: 1,
    gap: Spacing.half,
  },
  labelLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  labelText: {
    // Long titles without spaces must truncate inside the row, not overflow
    // under the value on the right.
    flexShrink: 1,
  },
  value: {
    flexShrink: 0,
    maxWidth: '50%',
  },
});
