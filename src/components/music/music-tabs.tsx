import { Album, Heart, MusicDoubleNote, Playlist, User } from 'iconoir-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';

import { PressableScale } from '@/components/ui/pressable-scale';
import { ThemedIcon, type AppIcon } from '@/components/ui/themed-icon';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type MusicSection = 'songs' | 'playlists' | 'albums' | 'artists' | 'favorites';

const SECTIONS: { value: MusicSection; label: string; icon: AppIcon }[] = [
  { value: 'songs', label: 'Songs', icon: MusicDoubleNote },
  { value: 'playlists', label: 'Playlists', icon: Playlist },
  { value: 'albums', label: 'Albums', icon: Album },
  { value: 'artists', label: 'Artists', icon: User },
  { value: 'favorites', label: 'Favorites', icon: Heart },
];

type MusicTabsProps = {
  value: MusicSection;
  onValueChange: (section: MusicSection) => void;
};

/** Inner top bar for switching the library view without extra routes. */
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
              accessibilityLabel={section.label}
              onPress={() => onValueChange(section.value)}
              style={[styles.tab, active && { backgroundColor: theme.tint }]}>
              <ThemedIcon
                icon={section.icon}
                size={20}
                color={active ? theme.background : theme.textSecondary}
              />
            </PressableScale>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: Spacing.half,
  },
  content: {
    flexDirection: 'row',
    gap: Spacing.half,
  },
  tab: {
    minWidth: 48,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 12,
    borderCurve: 'continuous',
  },
});
