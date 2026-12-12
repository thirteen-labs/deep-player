import { MagnifierIcon } from '@solar-icons/react-native/linear/magnifier';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { IconButton, PressableScale, SearchBar } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { IconSize } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';

type MediaListToolbarProps = {
  query: string;
  onQueryChange: (value: string) => void;
  showSearch?: boolean;
  placeholder?: string;
  onFilterPress?: () => void;
  /** Hands the current term to the global search screen. */
  onSearchAll?: () => void;
  filterActive?: boolean;
  resultCount?: number;
  action?: ReactNode;
};

/** Shared contextual search + filter row for media lists (new-design.md §7.3). */
export function MediaListToolbar({
  query,
  onQueryChange,
  showSearch = true,
  placeholder = 'Search this list…',
  onFilterPress,
  onSearchAll,
  filterActive = false,
  resultCount,
  action,
}: MediaListToolbarProps) {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      {showSearch ? (
        <SearchBar
          value={query}
          onChangeText={onQueryChange}
          placeholder={placeholder}
          accessibilityLabel={placeholder}
          style={[
            styles.search,
            filterActive && { borderWidth: 1, borderColor: theme.tint },
          ]}
        />
      ) : null}

      {onSearchAll && query.trim() ? (
        <IconButton
          icon={MagnifierIcon}
          accessibilityLabel="Search all media"
          size={44}
          iconSize={IconSize.action}
          variant="plain"
          onPress={onSearchAll}
        />
      ) : null}

      {onFilterPress ? (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={filterActive ? 'Edit filters' : 'Filter this list'}
          accessibilityState={{ selected: filterActive }}
          onPress={onFilterPress}
          style={[
            styles.filterButton,
            {
              backgroundColor: filterActive ? theme.backgroundSelected : theme.backgroundElement,
            },
          ]}>
          <ThemedText type="label" themeColor={filterActive ? 'tint' : 'textSecondary'}>
            Filter
          </ThemedText>
        </PressableScale>
      ) : null}

      {action}
      {resultCount != null ? (
        <ThemedText type="caption" themeColor="textSecondary" style={styles.count}>
          {resultCount}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.one,
  },
  search: {
    flex: 1,
    minWidth: 120,
  },
  filterButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
    borderRadius: 999,
    borderCurve: 'continuous',
  },
  count: {
    minWidth: 24,
    textAlign: 'right',
  },
});
