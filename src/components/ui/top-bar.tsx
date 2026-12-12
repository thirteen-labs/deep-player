import { AltArrowLeftIcon } from '@solar-icons/react-native/linear/alt-arrow-left';
import { BellIcon } from '@solar-icons/react-native/linear/bell';
import { MagnifierIcon } from '@solar-icons/react-native/linear/magnifier';
import { SortIcon } from '@solar-icons/react-native/linear/sort';
import { StarsIcon } from '@solar-icons/react-native/linear/stars';
import { router } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { IconSize } from '@/constants/typography';

import { AppLogo } from './app-logo';
import { IconButton } from './icon-button';
import { SortMenuButton } from './sort-menu-button';

type TopBarProps = {
  title?: string;
  showUniversalSort?: boolean;
  showSmartSort?: boolean;
  /** Show the universal search action. Enabled everywhere by default. */
  showSearch?: boolean;
  /** Override the default navigation to the search page. */
  onSearchPress?: () => void;
  showNotifications?: boolean;
  /** Show a back button instead of relying on the navigator header. */
  showBack?: boolean;
  /** Show the app logo at the start. Tab headers use their own title instead. */
  showLogo?: boolean;
};

/**
 * Shared top bar (new-design.md §3.2): 56dp tall, 20dp horizontal padding,
 * 32dp logo, 44x44dp actions with 21dp Solar icons.
 */
export function TopBar({
  title,
  showUniversalSort = false,
  showSmartSort = false,
  showSearch = true,
  onSearchPress,
  showNotifications = false,
  showBack = false,
  showLogo = true,
}: TopBarProps) {
  const { width } = useWindowDimensions();
  const compact = width < 560;

  return (
    <View style={styles.bar}>
      {showBack ? (
        <IconButton
          icon={AltArrowLeftIcon}
          accessibilityLabel="Back"
          size={44}
          iconSize={IconSize.action}
          onPress={() => router.back()}
        />
      ) : showLogo ? (
        <AppLogo compact={compact} onPress={() => router.push('/folders')} />
      ) : null}

      {title && (!showLogo || !compact || showBack) ? (
        <ThemedText type="heading" style={styles.title} numberOfLines={2}>
          {title}
        </ThemedText>
      ) : null}

      <View style={styles.actions}>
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
            size={44}
            iconSize={IconSize.action}
            onPress={onSearchPress ?? (() => router.push('/search'))}
          />
        ) : null}
        {showNotifications ? (
          <IconButton
            icon={BellIcon}
            accessibilityLabel="Notifications"
            size={44}
            iconSize={IconSize.action}
            onPress={() => router.push('/user')}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    width: '100%',
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.base,
    paddingHorizontal: Spacing.lg,
    backgroundColor: 'transparent',
  },
  title: {
    flexShrink: 1,
  },
  actions: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexShrink: 0,
  },
});
