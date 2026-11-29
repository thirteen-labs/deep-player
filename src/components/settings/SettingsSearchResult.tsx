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
        <ThemedText type="body">{entry.title}</ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {entry.category} › {entry.description}
        </ThemedText>
      </View>
      {valueLabel ? (
        <ThemedText type="caption" themeColor="textSecondary">
          {valueLabel}
        </ThemedText>
      ) : null}
      <Text style={{ color: theme.textSecondary, fontSize: 18 }}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.three, paddingHorizontal: Spacing.three },
  pressed: { opacity: 0.6 },
  labels: { flex: 1, gap: 2 },
});
