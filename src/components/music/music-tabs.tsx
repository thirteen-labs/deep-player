import { ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type MusicSection = 'songs' | 'playlists' | 'albums' | 'artists' | 'favorites';

const SECTIONS: { value: MusicSection; label: string; accessibilityLabel: string }[] = [
  { value: 'songs', label: 'Songs', accessibilityLabel: 'Songs' },
  { value: 'playlists', label: 'Lists', accessibilityLabel: 'Playlists' },
  { value: 'albums', label: 'Albums', accessibilityLabel: 'Albums' },
  { value: 'artists', label: 'Artists', accessibilityLabel: 'Artists' },
  { value: 'favorites', label: 'Saved', accessibilityLabel: 'Favorites' },
];

type MusicTabsProps = {
  value: MusicSection;
  onValueChange: (section: MusicSection) => void;
};

/**
 * Inner top bar for switching the library view without extra routes.
 * Horizontally scrollable category pills (new-design.md §7.2): 22dp radius
 * track, 12dp segment padding, 8dp gaps. Segments stay 44dp tall to meet
 * the accessibility minimum (§19) over the spec's 40dp visual height.
 */
export function MusicTabs({ value, onValueChange }: MusicTabsProps) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
      ]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.content}>
        {SECTIONS.map((section) => {
          const active = section.value === value;
          return (
            <PressableScale
              key={section.value}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={section.accessibilityLabel}
              onPress={() => onValueChange(section.value)}
              style={[styles.tab, active && { backgroundColor: theme.tint }]}>
              <ThemedText
                type="footnote"
                themeColor={active ? 'background' : 'textSecondary'}
                numberOfLines={1}>
                {section.label}
              </ThemedText>
            </PressableScale>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 22,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: Spacing.xs,
  },
  content: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  tab: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.two,
    borderRadius: 18,
    borderCurve: 'continuous',
  },
});
