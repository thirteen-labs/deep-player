import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

export interface SettingsEmptyStateProps {
  title?: string;
  message?: string;
}

export function SettingsEmptyState({ title = 'Nothing here', message = 'No settings match.' }: SettingsEmptyStateProps) {
  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      accessibilityLabel={`${title}. ${message}`}>
      <ThemedText type="heading" accessibilityRole="header">
        {title}
      </ThemedText>
      <ThemedText type="bodySmall" themeColor="textSecondary" style={styles.message}>
        {message}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', padding: Spacing.five, gap: Spacing.two },
  message: { textAlign: 'center' },
});
