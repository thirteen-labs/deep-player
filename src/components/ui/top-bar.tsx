import { AltArrowLeftIcon } from '@solar-icons/react-native/linear/alt-arrow-left';
import { BellIcon } from '@solar-icons/react-native/linear/bell';
import { MagnifierIcon } from '@solar-icons/react-native/linear/magnifier';
import { SortVerticalIcon as SortIcon } from '@solar-icons/react-native/linear/sort-vertical';
import { StarsIcon } from '@solar-icons/react-native/linear/stars';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { IconSize } from '@/constants/typography';

import { AppLogo } from './app-logo';
import { IconButton } from './icon-button';
import { LibraryListActionButtons } from './list-action-buttons';
import { ListLayoutButton } from './list-layout-button';
import { SortMenuButton } from './sort-menu-button';

type TopBarProps = {
  title?: string;
  showUniversalSort?: boolean;
  showSmartSort?: boolean;
  /** Show the universal search action. Enabled everywhere by default. */
  showSearch?: boolean;
  /** Override the default navigation to the search page. */
  onSearchPress?: () => void;
  /** Extra action rendered first, for example a sort trigger. */
  sort?: ReactNode;
  /** Show the active list's Select and Filter buttons. */
  showListActions?: boolean;
  /** Text style for the title. Defaults to the screen heading. */
  titleVariant?: 'heading' | 'title';
  /**
   * Title placement. `stacked` (default) puts the heading on its own row under
   * the logo/actions row; `inline` keeps it beside the logo in one row.
   */
  titleLayout?: 'stacked' | 'inline';
  showNotifications?: boolean;
  /** Show the list/grid layout switch. */
  showLayoutToggle?: boolean;
  /** Layout shown by the switch. Defaults to the shared layout setting. */
  layout?: 'grid' | 'list';
  /** Override the switch action, for example to change one list's layout. */
  onLayoutToggle?: () => void;
  /** Show a back button instead of relying on the navigator header. */
  showBack?: boolean;
  /** Use smaller left/right padding (8-10px) and full width for the bar. */
  compactEdges?: boolean;
  /** Show the app logo at the start. Tab headers use their own title instead. */
  showLogo?: boolean;
};

/**
 * Shared top bar (new-design.md §3.2): a 56dp logo/actions row, then the screen
 * heading on its own row at 20dp horizontal padding.
 */
export function TopBar({
  title,
  showUniversalSort = false,
  showSmartSort = false,
  showSearch = true,
  onSearchPress,
  sort,
  showListActions = false,
  titleVariant = 'title',
  titleLayout = 'stacked',
  showNotifications = false,
  showLayoutToggle = false,
  layout,
  onLayoutToggle,
  showBack = false,
  showLogo = true,
  compactEdges = false,
}: TopBarProps) {
  const { width } = useWindowDimensions();
  const compact = width < 560;
  const stacked = Boolean(title) && titleLayout === 'stacked';
  const inlineTitle = Boolean(title) && !stacked;

  return (
    <View style={styles.container}>
      <View style={[styles.bar, compactEdges && styles.barCompact]}>
        {showBack ? (
          <IconButton
            icon={AltArrowLeftIcon}
            accessibilityLabel="Back"
            size={36}
            iconSize={IconSize.smallAction}
            onPress={() => router.back()}
          />
        ) : showLogo ? (
          <AppLogo compact={compact} onPress={() => router.push('/folders')} />
        ) : null}

        <View style={styles.actions}>
          {sort}
          {showListActions ? <LibraryListActionButtons /> : null}
          {showLayoutToggle ? <ListLayoutButton layout={layout} onToggle={onLayoutToggle} /> : null}
          {showUniversalSort ? (
            <SortMenuButton accessibilityLabel="Sort by" icon={SortIcon} kind="universal" />
          ) : null}
          {showSmartSort ? (
            <SortMenuButton accessibilityLabel="Smart lists" icon={StarsIcon} kind="smart" />
          ) : null}
          {showSearch ? (
            <IconButton
              icon={MagnifierIcon}
              accessibilityLabel="Search"
              size={36}
              iconSize={IconSize.smallAction}
              onPress={onSearchPress ?? (() => router.push('/search'))}
            />
          ) : null}
          {showNotifications ? (
            <IconButton
              icon={BellIcon}
              accessibilityLabel="Notifications"
              size={36}
              iconSize={IconSize.smallAction}
              onPress={() => router.push('/user')}
            />
          ) : null}
        </View>
      </View>

      {title ? (
        <ThemedText
          type={titleVariant}
          accessibilityRole="header"
          numberOfLines={2}
          style={stacked ? styles.stackedTitle : inlineTitle ? styles.inlineTitle : undefined}>
          {title}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    paddingTop: Spacing.md,
    gap: Spacing.sm,
  },
  bar: {
    width: '100%',
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.base,
    paddingHorizontal: Spacing.lg,
    backgroundColor: 'transparent',
  },
  barCompact: {
    paddingHorizontal: Spacing.sm,
  },
  inlineTitle: {
    flexShrink: 1,
  },
  stackedTitle: {
    paddingHorizontal: Spacing.lg,
  },
  actions: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    flexShrink: 0,
  },
});
