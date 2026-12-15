import type { AppIcon } from './themed-icon';
import { StyleSheet, type AccessibilityState, type StyleProp, type ViewStyle } from 'react-native';

import { useLargeControls } from '@/features/settings/hooks/use-accessibility';
import { useTheme } from '@/hooks/use-theme';

import { PressableScale } from './pressable-scale';
import { ThemedIcon } from './themed-icon';

type IconButtonVariant = 'plain' | 'primary' | 'secondary';

type IconButtonProps = {
  icon: AppIcon;
  onPress?: () => void;
  accessibilityLabel: string;
  /** Outer button size in pixels. Defaults to 44. */
  size?: number;
  /** Icon size in pixels. Defaults to roughly half the button size. */
  iconSize?: number;
  variant?: IconButtonVariant;
  active?: boolean;
  disabled?: boolean;
  /** Additional state (busy, expanded, …) merged with disabled/selected. */
  accessibilityState?: AccessibilityState;
  style?: StyleProp<ViewStyle>;
};

/** Square/circular icon-only button used for player transport and list actions. */
export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  size = 44,
  iconSize,
  variant = 'plain',
  active = false,
  disabled = false,
  accessibilityState,
  style,
}: IconButtonProps) {
  const theme = useTheme();
  const largeControls = useLargeControls();
  // Respect an explicit smaller size (e.g. compact top-bar actions); the large
  // controls accessibility setting still raises the minimum to 56.
  const effectiveSize = largeControls ? Math.max(size, 56) : size;
  const background =
    variant === 'primary'
      ? theme.tint
      : variant === 'secondary' || active
        ? theme.backgroundSelected
        : 'transparent';
  const color =
    variant === 'primary' ? 'background' : active || variant === 'secondary' ? 'tint' : 'text';

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected: active, ...accessibilityState }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.base,
        {
          width: effectiveSize,
          height: effectiveSize,
          borderRadius: effectiveSize / 2,
          backgroundColor: background,
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}>
      <ThemedIcon icon={icon} size={iconSize ?? Math.round(effectiveSize * 0.5)} color={color} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
  },
});
