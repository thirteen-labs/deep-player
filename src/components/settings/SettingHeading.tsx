import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

export interface SettingHeadingProps {
  title: string;
  description?: string;
  titleStyle?: StyleProp<TextStyle>;
  /** Right-aligned value, swatch, or other decoration. */
  accessory?: ReactNode;
  /** Spacing between title, description and accessory. */
  gap?: number;
}

/** Title/description pair shared by the non-row settings controls. */
export function SettingHeading({
  title,
  description,
  titleStyle,
  accessory,
  gap = Spacing.half,
}: SettingHeadingProps) {
  return (
    <View style={[styles.heading, { gap }]}>
      <View style={[styles.labels, { gap }]}>
        <ThemedText type="body" style={titleStyle} accessibilityRole="header">
          {title}
        </ThemedText>
        {description ? (
          <ThemedText type="footnote" themeColor="textSecondary">
            {description}
          </ThemedText>
        ) : null}
      </View>
      {accessory}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, flex: 1 },
  labels: { flex: 1, gap: Spacing.half },
});
