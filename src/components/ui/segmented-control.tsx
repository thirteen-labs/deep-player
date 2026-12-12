import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { PressableScale } from './pressable-scale';
import { ThemedIcon, type AppIcon } from './themed-icon';

export type Segment<T extends string | number> = {
  label: string;
  value: T;
  /** Spoken label when the visible label is compact. */
  accessibilityLabel?: string;
  /** Optional leading Solar icon (used by the Folders header segments). */
  icon?: AppIcon;
};

type SegmentedControlProps<T extends string | number> = {
  options: Segment<T>[];
  value: T;
  onValueChange: (value: T) => void;
  /** Group name announced by screen readers. */
  accessibilityLabel?: string;
  /**
   * `default` keeps the solid tint selection used by playback speed etc.
   * `gradient` fills the selected segment with the primary action gradient,
   * spreads segments evenly, and expects icon-sized segments (new-design.md §4.3).
   */
  variant?: 'default' | 'gradient';
  style?: StyleProp<ViewStyle>;
  segmentStyle?: StyleProp<ViewStyle>;
};

/** Generic themed segmented control (playback speed, filters, folders header, etc.). */
export function SegmentedControl<T extends string | number>({
  options,
  value,
  onValueChange,
  accessibilityLabel,
  variant = 'default',
  style,
  segmentStyle,
}: SegmentedControlProps<T>) {
  const theme = useTheme();
  const isGradient = variant === 'gradient';

  return (
    <View
      accessible={!!accessibilityLabel}
      accessibilityRole={accessibilityLabel ? 'radiogroup' : undefined}
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.container,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        style,
      ]}>
      {options.map((option) => {
        const selected = option.value === value;
        const showGradient = isGradient && selected;
        return (
          <PressableScale
            key={String(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={option.accessibilityLabel ?? option.label}
            onPress={() => onValueChange(option.value)}
            style={[
              styles.segment,
              isGradient && styles.segmentFill,
              segmentStyle,
              selected && !isGradient && { backgroundColor: theme.tint },
              showGradient && styles.segmentGradient,
            ]}>
            {showGradient ? (
              <LinearGradient
                colors={[theme.gradientPrimaryStart, theme.gradientPrimaryEnd]}
                start={{ x: 0, y: 0.25 }}
                end={{ x: 1, y: 0.75 }}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            <View style={[styles.segmentContent, isGradient && styles.segmentContentFill]}>
              {option.icon ? (
                <ThemedIcon
                  icon={option.icon}
                  size={isGradient ? 20 : 18}
                  color={showGradient ? '#FFFFFF' : selected ? 'tint' : 'textSecondary'}
                />
              ) : null}
              <ThemedText
                type="label"
                themeColor={showGradient ? 'textPrimary' : selected ? 'background' : 'textSecondary'}
                style={showGradient ? styles.onGradient : undefined}>
                {option.label}
              </ThemedText>
            </View>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.half,
    borderRadius: Spacing.three,
    borderWidth: 1,
    borderCurve: 'continuous',
  },
  segment: {
    minHeight: 44,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.two,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentFill: {
    flex: 1,
    minHeight: 0,
  },
  segmentGradient: {
    overflow: 'hidden',
  },
  segmentContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  segmentContentFill: {
    gap: Spacing.sm,
  },
  onGradient: {
    color: '#FFFFFF',
  },
});
