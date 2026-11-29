import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { Spacing } from '@/constants/theme';
import { getTypographyStyles } from '@/constants/typography';
import { useFontScale } from '@/stores/font-size-store';

export interface SettingColorPickerProps {
  title: string;
  description?: string;
  value: string;
  onValueChange: (value: string) => void;
  /** Optional preset swatches. */
  presets?: string[];
  disabled?: boolean;
}

const HEX = /^#([0-9a-fA-F]{6})$/;

/** Accent / subtitle color. Simple hex input + swatches (production can mount a native color sheet). */
export function SettingColorPicker({
  title,
  description,
  value,
  onValueChange,
  presets = [],
  disabled,
}: SettingColorPickerProps) {
  const theme = useTheme();
  const fontScale = useFontScale();
  const [draft, setDraft] = useState(value);
  const invalid = draft.trim().length > 0 && !HEX.test(draft.trim());

  const commit = (text: string) => {
    const t = text.trim();
    if (HEX.test(t)) onValueChange(t);
  };

  return (
    <View style={[styles.container, disabled && styles.disabled]}>
      <View style={styles.header}>
        <View style={styles.labels}>
          <ThemedText type="body" accessibilityRole="header">
            {title}
          </ThemedText>
          {description ? (
            <ThemedText type="bodySmall" themeColor="textSecondary">
              {description}
            </ThemedText>
          ) : null}
        </View>
        <View
          style={[styles.swatch, { backgroundColor: HEX.test(draft) ? draft : value, borderColor: theme.border }]}
          importantForAccessibility="no-hide-descendants"
        />
      </View>
      <TextInput
        value={draft}
        editable={!disabled}
        onChangeText={(t) => {
          setDraft(t);
          commit(t);
        }}
        placeholder="#RRGGBB"
        placeholderTextColor={theme.textSecondary}
        autoCapitalize="none"
        autoCorrect={false}
        style={[getTypographyStyles(fontScale).body, styles.input, { color: theme.text, borderColor: theme.border }]}
        accessibilityLabel={`${title} hex color`}
        accessibilityHint="Enter a six digit hex color, for example #3B82F6"
        accessibilityState={{ disabled: !!disabled }}
      />
      {invalid ? (
        <ThemedText type="caption" themeColor="accent" accessibilityRole="alert">
          Enter a valid hex color such as #3B82F6.
        </ThemedText>
      ) : null}
      {presets.length ? (
        <View style={styles.presets} accessibilityRole="radiogroup" accessibilityLabel={`${title} presets`}>
          {presets.map((c) => (
            <Pressable
              key={c}
              disabled={disabled}
              accessibilityRole="radio"
              accessibilityLabel={`Color ${c}`}
              accessibilityState={{ checked: value.toLowerCase() === c.toLowerCase(), disabled: !!disabled }}
              onPress={() => {
                setDraft(c);
                onValueChange(c);
              }}
              style={[styles.preset, { backgroundColor: c, borderColor: theme.border }]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: Spacing.three, paddingHorizontal: Spacing.three, gap: Spacing.two },
  disabled: { opacity: 0.45 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  labels: { flex: 1, gap: 2 },
  swatch: { width: 32, height: 32, borderRadius: 8, borderWidth: 1 },
  input: { minHeight: 44, borderWidth: 1, borderRadius: 10, paddingVertical: Spacing.two, paddingHorizontal: Spacing.three },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  preset: { width: 44, height: 44, borderRadius: 8, borderWidth: 1 },
});
