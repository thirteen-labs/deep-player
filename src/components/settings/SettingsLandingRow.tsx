import { AltArrowRightIcon } from '@solar-icons/react-native/linear/alt-arrow-right';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { PressableScale, ThemedIcon, type AppIcon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { IconSize } from '@/constants/typography';

type SettingsLandingRowProps = {
  title: string;
  /** Short trailing value shown before the chevron. */
  value?: string;
  icon?: AppIcon;
  onPress?: () => void;
};

/**
 * Borderless, full-width settings row: outlined icon · label + description ·
 * chevron. Description sits below the title; chevron stays on the right.
 */
export function SettingsLandingRow({ title, value, icon, onPress }: SettingsLandingRowProps) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityValue={value ? { text: value } : undefined}
      onPress={onPress}
      style={styles.row}>
      {icon ? (
        <View style={styles.iconRing}>
          <ThemedIcon icon={icon} size={IconSize.lg} color="text" strokeWidth={1.5} />
        </View>
      ) : null}
      <View style={styles.labels}>
        <ThemedText type="bodySmall" style={styles.title} numberOfLines={1}>
          {title}
        </ThemedText>
        {value ? (
          <ThemedText type="caption" themeColor="textSecondary" style={styles.description} numberOfLines={2}>
            {value}
          </ThemedText>
        ) : null}
      </View>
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
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labels: {
    flex: 1,
    gap: 2,
  },
  title: {
    flexShrink: 1,
  },
  description: {
    flexShrink: 1,
  },
});