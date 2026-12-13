import { AltArrowRightIcon } from '@solar-icons/react-native/linear/alt-arrow-right';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { PressableScale, ThemedIcon, type AppIcon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { IconSize, Radius } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';
import { withAlpha } from '@/utils/color';

type SettingsLandingRowProps = {
  title: string;
  /** Short trailing value shown before the chevron. */
  value?: string;
  icon?: AppIcon;
  onPress?: () => void;
};

/**
 * Borderless, full-width settings row: outlined icon · label · trailing value ·
 * chevron. Deliberately card-free so the wallpaper stays visible behind it.
 */
export function SettingsLandingRow({ title, value, icon, onPress }: SettingsLandingRowProps) {
  const theme = useTheme();

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityValue={value ? { text: value } : undefined}
      onPress={onPress}
      style={styles.row}>
      {icon ? (
        <View style={[styles.iconRing, { borderColor: withAlpha(theme.text, 0.28) }]}>
          <ThemedIcon icon={icon} size={IconSize.lg} color="text" strokeWidth={1.5} />
        </View>
      ) : null}
      <ThemedText type="body" style={styles.title} numberOfLines={1}>
        {title}
      </ThemedText>
      <View style={styles.spacer} />
      {value ? (
        <ThemedText type="metadata" themeColor="textSecondary" style={styles.value} numberOfLines={1}>
          {value}
        </ThemedText>
      ) : null}
      <ThemedIcon icon={AltArrowRightIcon} size={IconSize.md} color="textMuted" />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.base,
  },
  iconRing: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flexShrink: 1,
  },
  spacer: {
    flex: 1,
  },
  value: {
    flexShrink: 1,
    maxWidth: '45%',
    textAlign: 'right',
  },
});
