import { CheckIcon } from '@solar-icons/react-native/linear/check';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { withAlpha } from '@/utils/color';

import { ThemedIcon } from './themed-icon';

export interface SelectionBadgeProps {
  selected: boolean;
  /** Overlay the artwork instead of occupying an inline slot. */
  overlay?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Selection checkbox used inline by track rows and overlaid on video tiles. */
export function SelectionBadge({ selected, overlay = false, style }: SelectionBadgeProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.badge,
        overlay && styles.overlay,
        {
          backgroundColor: selected
            ? theme.tint
            : overlay
              ? withAlpha(theme.background, 0.8)
              : 'transparent',
          borderColor: selected ? theme.tint : theme.border,
        },
        style,
      ]}>
      {selected ? <ThemedIcon icon={CheckIcon} size={14} color={theme.background} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: {
    position: 'absolute',
    top: Spacing.two,
    left: Spacing.two,
  },
});
