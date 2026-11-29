import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { Spacing } from '@/constants/theme';

export interface SettingsLoadingProps {
  message?: string;
}

/** Shown while settings hydrate (migration + validation finish). */
export function SettingsLoading({ message = 'Loading settings…' }: SettingsLoadingProps) {
  const theme = useTheme();
  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={message}
      accessibilityLiveRegion="polite">
      <ActivityIndicator color={theme.accent} accessibilityLabel={message} />
      <ThemedText type="bodySmall" themeColor="textSecondary">
        {message}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.five, gap: Spacing.three },
});
