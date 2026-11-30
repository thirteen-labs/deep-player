import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { Spacing } from '@/constants/theme';

export interface SettingsCategoryCardProps {
  title: string;
  description?: string;
  /** Optional secondary label showing active configuration, e.g. "Dark Pulse". */
  value?: string;
  icon?: React.ReactNode;
  onPress?: () => void;
}

export function SettingsCategoryCard({ title, description, value, icon, onPress }: SettingsCategoryCardProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={description ? `${title}, ${description}` : title}
      accessibilityValue={value ? { text: value } : undefined}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        pressed && styles.pressed,
      ]}>
      {icon ? <View style={[styles.icon, { backgroundColor: theme.backgroundSelected }]}>{icon}</View> : null}
      <View style={styles.labels}>
        <View style={styles.titleRow}>
          <ThemedText type="callout" style={styles.title}>
            {title}
          </ThemedText>
          {value ? (
            <ThemedText type="footnote" themeColor="textSecondary" style={styles.value}>
              {value}
            </ThemedText>
          ) : null}
        </View>
        {description ? (
          <ThemedText type="footnote" themeColor="textSecondary">
            {description}
          </ThemedText>
        ) : null}
      </View>
      <Text importantForAccessibility="no" style={[styles.chevron, { color: theme.textSecondary }]}>
        ›
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: Spacing.three,
  },
  pressed: { opacity: 0.7 },
  icon: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  labels: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  title: { flexShrink: 1 },
  value: { flexShrink: 1 },
  chevron: { fontSize: 16 },
});
