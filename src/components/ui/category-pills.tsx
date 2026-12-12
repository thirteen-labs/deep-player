import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { PressableScale } from './pressable-scale';
import { ThemedIcon, type AppIcon } from './themed-icon';

export type CategoryPillOption<T extends string> = {
  value: T;
  label: string;
  icon: AppIcon;
};

type CategoryPillsProps<T extends string> = {
  options: readonly CategoryPillOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  accessibilityLabel?: string;
};

/**
 * Rounded category pills with an icon and a label (new-design.md §7.2). The
 * pills wrap onto as many rows as the width needs. The active pill uses the
 * theme tint; the others use the theme surface and border.
 */
export function CategoryPills<T extends string>({
  options,
  value,
  onValueChange,
  accessibilityLabel,
}: CategoryPillsProps<T>) {
  const theme = useTheme();

  return (
    <View style={styles.row} accessibilityLabel={accessibilityLabel}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <PressableScale
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={option.label}
            onPress={() => onValueChange(option.value)}
            style={[
              styles.pill,
              {
                backgroundColor: active ? theme.tint : theme.backgroundElement,
                borderColor: active ? theme.tint : theme.border,
              },
            ]}>
            <ThemedIcon
              icon={option.icon}
              size={18}
              color={active ? theme.background : theme.textSecondary}
            />
            <ThemedText
              type="footnote"
              themeColor={active ? 'background' : 'textSecondary'}
              numberOfLines={1}>
              {option.label}
            </ThemedText>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  pill: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: 20,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
});
