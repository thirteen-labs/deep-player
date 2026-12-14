import { FolderIcon } from '@solar-icons/react-native/linear/folder';
import { MusicNoteIcon } from '@solar-icons/react-native/linear/music-note';
import { SettingsIcon } from '@solar-icons/react-native/linear/settings';
import { VideoLibraryIcon } from '@solar-icons/react-native/linear/video-library';
import { Tabs } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { GlassView } from '@/components/ui/glass-view';
import { ThemedIcon, type AppIcon } from '@/components/ui/themed-icon';
import { Spacing } from '@/constants/theme';
import { IconSize, Radius } from '@/constants/typography';
import { useMotionEnabled } from '@/features/settings/hooks/use-motion';
import { useTheme } from '@/hooks/use-theme';
import { withAlpha } from '@/utils/color';
import { perfMark } from '@/lib/perf';

const TABS = [
  { name: 'folders', label: 'Folders', icon: FolderIcon },
  { name: 'music', label: 'Music', icon: MusicNoteIcon },
  { name: 'videos', label: 'Videos', icon: VideoLibraryIcon },
  { name: 'user', label: 'Settings', icon: SettingsIcon },
] as const satisfies readonly {
  name: string;
  label: string;
  icon: AppIcon;
}[];

/**
 * Tab navigator with a floating, frosted tab pill on every platform.
 *
 * Uses Expo Router's JavaScript tabs (React Navigation bottom tabs) as the
 * navigator so the bar is always mounted, then replaces the default bar with
 * the custom pill. The headless `expo-router/ui` tabs are experimental and can
 * fail to render the TabList, which left the app without a bottom bar.
 */
export default function FloatingTabs() {
  return (
    <Tabs
      tabBar={FloatingTabBar}
      screenOptions={{ headerShown: false, tabBarHideOnKeyboard: true }}>
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.label }} />
      ))}
    </Tabs>
  );
}

/**
 * `tabBar` is invoked as a plain render function, not as a component, so it
 * must not call hooks. React Compiler adds a memo cache to functions that look
 * like components, so this wrapper opts out. The real component below owns
 * hooks.
 */
function FloatingTabBar(props: BottomTabBarProps) {
  'use no memo';
  return <FloatingTabBarContent {...props} />;
}

function FloatingTabBarContent({ state, navigateToTab, insets }: BottomTabBarProps) {
  const theme = useTheme();

  return (
    <View
      pointerEvents="box-none"
      style={[styles.tabListContainer, { paddingBottom: insets.bottom + Spacing.sm }]}>
      <GlassView
        accessibilityRole="tablist"
        accessibilityLabel="Main tabs"
        style={[
          styles.innerContainer,
          {
            backgroundColor: theme.surfaceGlass,
            borderColor: theme.border,
            boxShadow: `0 10px 28px ${withAlpha('#000000', 0.38)}`,
          },
        ]}>
        {state.routes.map((route, index) => {
          const tab = TABS.find((item) => item.name === route.name);
          if (!tab) return null;
          const focused = state.index === index;
          return (
            <TabButton
              key={route.key}
              label={tab.label}
              icon={tab.icon}
              focused={focused}
              onPress={() => {
                perfMark('tab:press');
                navigateToTab(route.key);
              }}
            />
          );
        })}
      </GlassView>
    </View>
  );
}

type TabButtonProps = {
  label: string;
  icon: AppIcon;
  focused: boolean;
  onPress: () => void;
};

function TabButton({ label, icon: Icon, focused, onPress }: TabButtonProps) {
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const scale = useSharedValue(1);

  // Subtle spring for the selected item (new-design.md §17); static when the
  // user prefers reduced motion.
  useEffect(() => {
    scale.value = motionEnabled
      ? withSpring(focused ? 1.07 : 1, { damping: 18, stiffness: 280 })
      : 1;
  }, [focused, motionEnabled, scale]);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tabButton,
        focused && {
          backgroundColor: theme.selectedNavBackground,
          borderColor: theme.selectedNavBorder,
        },
        pressed && styles.pressed,
      ]}>
      <Animated.View style={[styles.tabContent, animatedStyle]}>
        <ThemedIcon
          icon={Icon}
          size={IconSize.nav}
          color={focused ? 'textAccent' : 'textMuted'}
          strokeWidth={focused ? 2.2 : 1.8}
          fill={focused ? theme.textAccent : 'none'}
        />
        <ThemedText type="navLabel" themeColor={focused ? 'textAccent' : 'textMuted'} numberOfLines={1}>
          {label}
        </ThemedText>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tabListContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Spacing.base,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  innerContainer: {
    height: 72,
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.xs,
    borderRadius: Radius.nav,
    borderCurve: 'continuous',
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-evenly',
    gap: Spacing.xs,
    width: '100%',
    maxWidth: 420,
  },
  tabButton: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: 'transparent',
    borderCurve: 'continuous',
  },
  tabContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.half,
  },
  pressed: {
    opacity: 0.7,
  },
});
