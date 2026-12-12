import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { GlassView, PressableScale, ThemedIcon, type AppIcon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { IconSize, Radius } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';
import { withAlpha } from '@/utils/color';

type SettingsTileProps = {
  label: string;
  icon: AppIcon;
  onPress: () => void;
  /** Icon tint for this tile. Defaults to the theme tint. */
  accent?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * Quick-access tile (new-design.md §14): 100dp tall, 20dp radius, 28dp icon.
 * Tiles share the row width equally via the grid in the Settings tab.
 */
export function SettingsTile({ label, icon, onPress, accent, style }: SettingsTileProps) {
  const theme = useTheme();
  const color = accent ?? theme.tint;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.pressable, style]}>
      <GlassView style={styles.tile}>
        <View style={[styles.iconBadge, { backgroundColor: withAlpha(color, 0.18) }]}>
          <ThemedIcon icon={icon} size={IconSize.xl} color={color} />
        </View>
        <ThemedText type="label" numberOfLines={2} style={styles.label}>
          {label}
        </ThemedText>
      </GlassView>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  pressable: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  tile: {
    flex: 1,
    minHeight: 100,
    padding: Spacing.sm,
    borderRadius: Radius.xl,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    textAlign: 'center',
  },
});
