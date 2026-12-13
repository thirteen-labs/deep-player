import type { PropsWithChildren, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { Spacing } from '@/constants/theme';

export interface SettingsSectionProps {
  title?: string;
  description?: string;
  footer?: ReactNode;
}

/** Group related settings. */
export function SettingsSection({ title, description, footer, children }: PropsWithChildren<SettingsSectionProps>) {
  const theme = useTheme();
  return (
    <View style={styles.container}>
      {title ? (
        <ThemedText type="eyebrow" themeColor="textSecondary" accessibilityRole="header" style={styles.title}>
          {title}
        </ThemedText>
      ) : null}
      {description ? (
        <ThemedText type="caption" themeColor="textSecondary" style={styles.description}>
          {description}
        </ThemedText>
      ) : null}
      <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
        {children}
      </View>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.sm, marginVertical: Spacing.sm },
  title: { paddingHorizontal: Spacing.base },
  description: { paddingHorizontal: Spacing.base },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, overflow: 'hidden' },
  footer: { paddingHorizontal: Spacing.base },
});
