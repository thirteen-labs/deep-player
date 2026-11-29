import { StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { getTypographyStyles } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';
import { useFontScale } from '@/stores/font-size-store';

export interface SettingTextInputProps {
  title: string;
  description?: string;
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  /** Format hint announced by screen readers. */
  hint?: string;
  /** Inline validation message, announced as an alert. */
  error?: string;
  disabled?: boolean;
  maxLength?: number;
}

/** Free-text setting (subtitle language, theme id, etc.). */
export function SettingTextInput({
  title,
  description,
  value,
  onValueChange,
  placeholder,
  hint,
  error,
  disabled,
  maxLength,
}: SettingTextInputProps) {
  const theme = useTheme();
  const fontScale = useFontScale();
  return (
    <View style={[styles.container, disabled && styles.disabled]}>
      <ThemedText type="body" accessibilityRole="header">
        {title}
      </ThemedText>
      {description ? (
        <ThemedText type="bodySmall" themeColor="textSecondary">
          {description}
        </ThemedText>
      ) : null}
      <TextInput
        value={value}
        editable={!disabled}
        onChangeText={onValueChange}
        placeholder={placeholder}
        placeholderTextColor={theme.textSecondary}
        maxLength={maxLength}
        autoCapitalize="none"
        autoCorrect={false}
        style={[
          getTypographyStyles(fontScale).body,
          styles.input,
          { color: theme.text, borderColor: theme.border, backgroundColor: theme.background },
        ]}
        accessibilityLabel={title}
        accessibilityHint={hint}
        accessibilityState={{ disabled: !!disabled }}
      />
      {error ? (
        <ThemedText type="caption" themeColor="accent" accessibilityRole="alert">
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: Spacing.three, paddingHorizontal: Spacing.three, gap: Spacing.two },
  disabled: { opacity: 0.45 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    minHeight: 44,
  },
});
