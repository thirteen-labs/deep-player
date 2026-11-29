import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useSettingHaptics } from '@/features/settings/hooks/use-setting-haptics';
import { useTheme } from '@/hooks/use-theme';
import { Spacing } from '@/constants/theme';

export interface SettingSelectorOption {
  value: string;
  label: string;
}

export interface SettingSelectorProps {
  title: string;
  description?: string;
  value: string;
  options: SettingSelectorOption[];
  onValueChange: (value: string) => void;
  disabled?: boolean;
}

/** Single-choice mutually-exclusive options rendered inline. */
export function SettingSelector({
  title,
  description,
  value,
  options,
  onValueChange,
  disabled,
}: SettingSelectorProps) {
  const theme = useTheme();
  const haptic = useSettingHaptics();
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
      <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel={title}>
        {options.map((opt) => {
          const selected = opt.value === value;
          return (
            <Pressable
              key={opt.value}
              accessibilityRole="radio"
              accessibilityLabel={opt.label}
              accessibilityState={{ checked: selected, disabled }}
              disabled={disabled}
              onPress={() => {
                haptic();
                onValueChange(opt.value);
              }}
              style={[
                styles.option,
                { borderColor: selected ? theme.accent : theme.border, backgroundColor: selected ? theme.accent : 'transparent' },
              ]}>
              <ThemedText type="bodySmall" themeColor={selected ? 'background' : 'text'}>
                {opt.label}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: Spacing.three, paddingHorizontal: Spacing.three, gap: Spacing.two },
  disabled: { opacity: 0.45 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  option: {
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: Spacing.three,
  },
});
