import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

export interface SettingInfoProps {
  title?: string;
  message: string;
  /** 'info' | 'warning' | 'unavailable' */
  tone?: 'info' | 'warning' | 'unavailable';
}

/** Non-interactive explanatory text. */
export function SettingInfo({ title, message, tone = 'info' }: SettingInfoProps) {
  const announced = tone === 'warning' || tone === 'unavailable';
  return (
    <View
      style={styles.container}
      accessible={announced}
      accessibilityRole={announced ? 'alert' : undefined}
      accessibilityLiveRegion={announced ? 'polite' : undefined}>
      {title ? (
        <ThemedText type="bodySmall" themeColor="text">
          {title}
        </ThemedText>
      ) : null}
      <ThemedText type="footnote" themeColor={tone === 'warning' ? 'accent' : 'textSecondary'}>
        {message}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: Spacing.sm, paddingHorizontal: Spacing.base, gap: Spacing.xs },
});
