import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';

import { TopBar } from './top-bar';

type LibraryTopBarProps = {
  title: string;
  /** Show the app logo before the title. */
  showLogo?: boolean;
  showLayoutToggle?: boolean;
  /** Layout shown by the switch. Defaults to the shared layout setting. */
  layout?: 'grid' | 'list';
  /** Override the switch action, for example to change one list's layout. */
  onLayoutToggle?: () => void;
  /** Sort action shown at the end of the top row. */
  sort?: ReactNode;
  /** Show the active list's Select and Filter buttons. Defaults to true. */
  showListActions?: boolean;
  onSearchPress?: () => void;
  /** Optional second row, for example section tabs. */
  children?: ReactNode;
};

/**
 * Shared header for the Folders, Videos and Music library tabs: logo, title,
 * sort, list/grid switch and search, plus an optional row of section tabs.
 */
export function LibraryTopBar({
  title,
  showLogo = true,
  showLayoutToggle = false,
  layout,
  onLayoutToggle,
  sort,
  showListActions = true,
  onSearchPress,
  children,
}: LibraryTopBarProps) {
  return (
    <View style={styles.container}>
      <TopBar
        title={title}
        showLogo={showLogo}
        showLayoutToggle={showLayoutToggle}
        layout={layout}
        onLayoutToggle={onLayoutToggle}
        sort={sort}
        showListActions={showListActions}
        onSearchPress={onSearchPress}
      />
      {children ? <View style={styles.row}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: Spacing.sm,
  },
});
