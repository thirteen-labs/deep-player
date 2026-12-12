import type { AppIcon } from './themed-icon';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

import { ThemedIcon } from './themed-icon';

type EmptyStateProps = {
  message: string;
  description?: string;
  icon?: AppIcon;
  action?: ReactNode;
};

/** Centered placeholder for empty lists and unavailable content (new-design.md §16). */
export function EmptyState({ message, description, icon, action }: EmptyStateProps) {
  return (
    <View style={styles.container}>
      {icon ? <ThemedIcon icon={icon} size={48} color="textSecondary" strokeWidth={1.5} /> : null}
      <View
        accessible
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${message}.${description ? ` ${description}` : ''}`}
        style={styles.copy}>
        <ThemedText type="heading" style={styles.message}>
          {message}
        </ThemedText>
        {description ? (
          <ThemedText type="bodySmall" themeColor="textSecondary" style={styles.description}>
            {description}
          </ThemedText>
        ) : null}
      </View>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.five,
    paddingHorizontal: Spacing.three,
  },
  copy: {
    alignItems: 'center',
    gap: Spacing.half,
  },
  message: {
    textAlign: 'center',
  },
  description: {
    textAlign: 'center',
  },
});
