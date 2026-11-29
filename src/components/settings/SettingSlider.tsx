import Slider from '@react-native-community/slider';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { Spacing } from '@/constants/theme';

export interface SettingSliderProps {
  title: string;
  description?: string;
  value: number;
  minimumValue: number;
  maximumValue: number;
  step?: number;
  /** Commit on release; live value shown while dragging. */
  onValueChange: (value: number) => void;
  formatValue?: (value: number) => string;
  disabled?: boolean;
}

/** Continuous numeric settings. */
export function SettingSlider({
  title,
  description,
  value,
  minimumValue,
  maximumValue,
  step,
  onValueChange,
  formatValue,
  disabled,
}: SettingSliderProps) {
  const theme = useTheme();
  const [dragging, setDragging] = useState<number | null>(null);
  const shown = dragging ?? value;
  const fmt = formatValue ?? ((v: number) => `${Math.round(v * 100) / 100}`);

  return (
    <View style={[styles.container, disabled && styles.disabled]}>
      <View style={styles.header}>
        <ThemedText type="body" style={styles.title} accessibilityRole="header">
          {title}
        </ThemedText>
        <ThemedText type="bodySmall" themeColor="textSecondary">
          {fmt(shown)}
        </ThemedText>
      </View>
      {description ? (
        <ThemedText type="bodySmall" themeColor="textSecondary">
          {description}
        </ThemedText>
      ) : null}
      <Slider
        style={styles.slider}
        value={shown}
        minimumValue={minimumValue}
        maximumValue={maximumValue}
        step={step}
        disabled={disabled}
        minimumTrackTintColor={theme.accent}
        maximumTrackTintColor={theme.border}
        thumbTintColor={theme.accent}
        onValueChange={(v) => setDragging(v)}
        onSlidingComplete={(v) => {
          setDragging(null);
          onValueChange(v);
        }}
        accessibilityLabel={title}
        accessibilityRole="adjustable"
        accessibilityValue={{
          min: minimumValue,
          max: maximumValue,
          now: shown,
          text: fmt(shown),
        }}
        accessibilityState={{ disabled: !!disabled }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: Spacing.three, paddingHorizontal: Spacing.three, gap: Spacing.one },
  disabled: { opacity: 0.45 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { flex: 1 },
  slider: { width: '100%', height: 44 },
});
