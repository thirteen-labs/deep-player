import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { getTypographyStyles } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';
import { useFontScale } from '@/stores/font-size-store';

export interface SettingsSearchBarProps {
  value?: string;
  onChangeText?: (text: string) => void;
  onPress?: () => void;
  placeholder?: string;
  editable?: boolean;
}

export function SettingsSearchBar({
  value,
  onChangeText,
  onPress,
  placeholder = 'Search settings…',
  editable = true,
}: SettingsSearchBarProps) {
  const theme = useTheme();
  const fontScale = useFontScale();
  const icon = (
    <Text importantForAccessibility="no" style={[styles.icon, { color: theme.textSecondary }]}>
      ⌕
    </Text>
  );
  const clearButton = value ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Clear search"
      onPress={() => onChangeText?.('')}
      hitSlop={8}
      style={styles.clear}>
      <Text importantForAccessibility="no" style={[styles.icon, { color: theme.textSecondary }]}>
        ✕
      </Text>
    </Pressable>
  ) : null;

  // Navigation triggers must not wrap an editable TextInput: nested controls
  // create duplicate focus stops and conflicting screen-reader actions.
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Search settings"
        onPress={onPress}
        style={[styles.bar, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
        {icon}
        <ThemedText type="bodySmall" themeColor="textSecondary" style={styles.input}>
          {placeholder}
        </ThemedText>
      </Pressable>
    );
  }

  return (
    <View style={[styles.bar, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      {icon}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        placeholder={placeholder}
        placeholderTextColor={theme.textSecondary}
        style={[getTypographyStyles(fontScale).bodySmall, styles.input, { color: theme.text }]}
        returnKeyType="search"
        accessibilityLabel="Search settings"
      />
      {clearButton}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    minHeight: 44,
  },
  icon: { fontSize: 16 },
  input: { flex: 1, padding: 0 },
  clear: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
