import { AltArrowLeftIcon } from '@solar-icons/react-native/linear/alt-arrow-left';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedIcon } from '@/components/ui/themed-icon';
import { Spacing } from '@/constants/theme';
import { IconSize } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';

export interface SettingsHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  action?: React.ReactNode;
}

export function SettingsHeader({ title, subtitle, onBack, action }: SettingsHeaderProps) {
  const theme = useTheme();
  return (
    <View style={styles.container}>
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={onBack}
          style={[styles.back, { borderColor: theme.border }]}>
          <ThemedIcon icon={AltArrowLeftIcon} size={IconSize.md} color="text" />
        </Pressable>
      ) : null}
      <View style={styles.labels}>
        <ThemedText type="title" accessibilityRole="header">
          {title}
        </ThemedText>
        {subtitle ? (
          <ThemedText type="footnote" themeColor="textSecondary">
            {subtitle}
          </ThemedText>
        ) : null}
      </View>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.two },
  back: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  labels: { flex: 1, gap: 2 },
  action: { marginLeft: 'auto' },
});
