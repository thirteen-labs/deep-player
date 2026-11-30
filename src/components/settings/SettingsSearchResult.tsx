import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { Spacing } from '@/constants/theme';

import type { SettingSearchEntry } from '@/features/settings/search/settings.registry';

export interface SettingsSearchResultProps {
  entry: SettingSearchEntry;
  onPress: (entry: SettingSearchEntry) => void;
  /** Current value label where useful. */
  valueLabel?: string;
}

export function SettingsSearchResult({ entry, onPress, valueLabel }: SettingsSearchResultProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${entry.title}, ${entry.category}`}
      onPress={() => onPress(entry)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.labels}>
        <ThemedText type="body" numberOfLines={2}>
          {entry.title}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary" numberOfLines={2}>
          {entry.category} › {entry.description}
        </ThemedText>
      </View>
      {valueLabel ? (
        <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1} style={styles.value}>
          {valueLabel}
        </ThemedText>
      ) : null}
      <Text
        importantForAccessibility="no"
        style={{ color: theme.textSecondary, fontSize: 16 }}>
        ›
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.three, paddingHorizontal: Spacing.three },
  pressed: { opacity: 0.6 },
  labels: { flex: 1, gap: 2 },
  value: { flexShrink: 1, maxWidth: '35%' },
});
