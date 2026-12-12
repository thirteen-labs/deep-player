import { LinearGradient } from 'expo-linear-gradient';
import type { AppIcon } from './themed-icon';
import { StyleSheet, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useLargeControls } from '@/features/settings/hooks/use-accessibility';
import { useTheme } from '@/hooks/use-theme';

import { PressableScale } from './pressable-scale';
import { ThemedIcon } from './themed-icon';

type AppButtonVariant = 'primary' | 'secondary' | 'ghost' | 'gradient';

type AppButtonProps = {
  label: string;
  /** Spoken label when the visible label needs more context. */
  accessibilityLabel?: string;
  onPress?: () => void;
  /**
   * `gradient` fills the button with the primary action gradient
   * (new-design.md §2.2) with white text — reserved for the one primary
   * action on a surface, e.g. "New List".
   */
  variant?: AppButtonVariant;
  icon?: AppIcon;
  size?: 'small' | 'medium';
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
};

/** Themed action button. Use for primary, secondary and quiet inline actions. */
export function AppButton({
  label,
  accessibilityLabel,
  onPress,
  variant = 'secondary',
  icon,
  size = 'medium',
  disabled = false,
  fullWidth = false,
  style,
  labelStyle,
}: AppButtonProps) {
  const theme = useTheme();
  const largeControls = useLargeControls();
  const isGradient = variant === 'gradient';
  const background =
    variant === 'primary'
      ? theme.tint
      : variant === 'secondary'
        ? theme.backgroundElement
        : 'transparent';
  const textColor: 'background' | 'tint' | 'text' =
    variant === 'primary' ? 'background' : variant === 'ghost' ? 'tint' : 'text';
  const onGradientStyle: TextStyle | undefined = isGradient ? { color: '#FFFFFF' } : undefined;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.base,
        size === 'small' ? styles.small : styles.medium,
        largeControls && styles.largeControls,
        {
          backgroundColor: background,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
          opacity: disabled ? 0.5 : 1,
        },
        isGradient && styles.gradientClip,
        style,
      ]}>
      {isGradient ? (
        <LinearGradient
          colors={[theme.gradientPrimaryStart, theme.gradientPrimaryEnd]}
          start={{ x: 0, y: 0.25 }}
          end={{ x: 1, y: 0.75 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {icon ? (
        <ThemedIcon
          icon={icon}
          size={size === 'small' ? 16 : 18}
          color={isGradient ? '#FFFFFF' : textColor}
        />
      ) : null}
      <ThemedText
        type="label"
        themeColor={isGradient ? 'textPrimary' : textColor}
        style={[onGradientStyle, labelStyle]}>
        {label}
      </ThemedText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    borderRadius: Spacing.three,
    borderCurve: 'continuous',
  },
  gradientClip: {
    overflow: 'hidden',
  },
  small: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  medium: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  largeControls: {
    minHeight: 56,
    paddingVertical: Spacing.four,
  },
});
