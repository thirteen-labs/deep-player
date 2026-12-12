import { CloseIcon } from '@solar-icons/react-native/linear/close';
import { MagnifierIcon } from '@solar-icons/react-native/linear/magnifier';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { Spacing } from '@/constants/theme';
import { getTypographyStyles } from '@/constants/typography';
import { useFontScale } from '@/stores/font-size-store';
import { useTheme } from '@/hooks/use-theme';

import { ThemedIcon } from './themed-icon';

type SearchBarProps = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  accessibilityLabel?: string;
  onSubmitEditing?: TextInputProps['onSubmitEditing'];
  autoFocus?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * Library search field (new-design.md §7.3/§9): 48dp tall, 24dp radius,
 * surface-input fill, 20dp Solar search icon, clear action when text exists.
 */
export function SearchBar({
  value,
  onChangeText,
  placeholder = 'Search',
  accessibilityLabel = 'Search',
  onSubmitEditing,
  autoFocus = false,
  style,
}: SearchBarProps) {
  const theme = useTheme();
  const fontScale = useFontScale();
  const textStyles = getTypographyStyles(fontScale);

  return (
    <View style={[styles.bar, { backgroundColor: theme.surfaceInput }, style]}>
      <ThemedIcon icon={MagnifierIcon} size={20} color="textMuted" />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.textMuted}
        accessibilityLabel={accessibilityLabel}
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus={autoFocus}
        returnKeyType="search"
        onSubmitEditing={onSubmitEditing}
        style={[styles.input, textStyles.bodySmall, { color: theme.text }]}
      />
      {value.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          hitSlop={Spacing.xs}
          onPress={() => onChangeText('')}
          style={({ pressed }) => [styles.clear, pressed && styles.clearPressed]}>
          <ThemedIcon icon={CloseIcon} size={18} color="textSecondary" />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.base,
    borderRadius: 24,
    borderCurve: 'continuous',
  },
  input: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 0,
  },
  clear: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearPressed: {
    opacity: 0.6,
  },
});
