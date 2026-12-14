import '../global.css';

import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo } from 'react';
import {
  configureReanimatedLogger,
  ReanimatedLogLevel,
} from 'react-native-reanimated';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AppErrorBoundary } from '@/components/error-boundary';
import { EqualizerPersistence } from '@/components/equalizer-persistence';
import { FontSizePersistence } from '@/components/font-size-persistence';
import { LayoutPersistence } from '@/components/layout-persistence';
import { LibraryCacheWarmer } from '@/components/library-cache-warmer';
import { PermissionRequests } from '@/components/permission-requests';
import { PlayerEngine } from '@/components/player-engine';
import { SortSheetHost } from '@/components/sort-sheet-host';
import { ThemePersistence } from '@/components/theme-persistence';
import { TrackSheetHost } from '@/components/track-sheet-host';
import { LoadingOverlay, ScanProgressModal } from '@/components/ui';
import { initAudioSession } from '@/lib/audio/init';
import { installCrashHandlers } from '@/lib/errors';
import { perfMark, perfMeasure, perfSampleMemory, perfSinceSessionStart } from '@/lib/perf';
import { installAppStateCoordinator } from '@/lib/lifecycle/app-state';
import { THEME_CONFIG } from '@/constants/theme';
import { useResolvedTheme } from '@/hooks/use-theme';
import { AppLockGate } from '@/features/settings/runtime/app-lock';
import { DebugOverlay } from '@/features/settings/runtime/debug-overlay';
import { SettingsRuntime } from '@/features/settings/runtime/settings-runtime';
import { useSettingsStore } from '@/features/settings/store/settings.store';
import { restorePlayerSession, startSessionPersistence } from '@/stores/player-store';

// Reanimated 4 ignores dependency arrays on native. @gorhom/bottom-sheet still
// passes them, so keep those compatibility warnings out of the Expo Go log.
configureReanimatedLogger({
  level: ReanimatedLogLevel.error,
  strict: false,
});

SplashScreen.preventAutoHideAsync();
installCrashHandlers();
perfMark('startup:module');

export default function RootLayout() {
  const { theme } = useResolvedTheme();
  const settingsHydrated = useSettingsStore((s) => s.hydrated);

  // Inter (new-design.md §2.3). Family names match `FontFamily` in
  // src/constants/typography.ts. A load error falls back to the system font
  // instead of blocking the app on the loading overlay.
  const [fontsLoaded, fontError] = useFonts({
    'Inter-Regular': require('../../assets/fonts/inter-regular.ttf'),
    'Inter-Medium': require('../../assets/fonts/inter-medium.ttf'),
    'Inter-SemiBold': require('../../assets/fonts/inter-semibold.ttf'),
    'Inter-Bold': require('../../assets/fonts/inter-bold.ttf'),
  });
  const fontsReady = fontsLoaded || !!fontError;
  // Only settings + fonts are required for a correct first frame. Theme and
  // font-size mirrors can hydrate afterwards without holding the UI hostage.
  const uiReady = settingsHydrated && fontsReady;

  const navTheme = useMemo(() => {
    const base = theme.isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      dark: theme.isDark,
      colors: {
        ...base.colors,
        primary: theme.primary,
        background: theme.background,
        card: theme.tabBarBackground,
        text: theme.textPrimary,
        border: theme.border,
        notification: theme.secondary,
      },
    };
  }, [theme]);

  // Native work that is not needed to draw the first frame is deferred until
  // the UI is ready (fix-list M4).
  useEffect(() => {
    if (!uiReady) return;
    void initAudioSession().catch((error) => {
      console.warn('Audio session init failed', error);
    });
  }, [uiReady]);

  useEffect(() => {
    if (!uiReady) return;
    perfMeasure('startup:toUiReady', 'startup:module');
    perfSampleMemory('startup');
    const stopPersisting = startSessionPersistence();
    void restorePlayerSession().catch((error: unknown) => {
      console.warn('Player session restore failed', error);
    });
    return stopPersisting;
  }, [uiReady]);

  useEffect(() => {
    perfSinceSessionStart('startup:firstLayout');
    return installAppStateCoordinator();
  }, []);

  useEffect(() => {
    if (!THEME_CONFIG.settings.applyToSystemBars) return;
    void SystemUI.setBackgroundColorAsync(theme.background).catch((error) => {
      console.warn('System UI background update failed', error);
    });
  }, [theme.background]);

  return (
    <>
      <ThemePersistence />
      <FontSizePersistence />
      <LayoutPersistence />
      <EqualizerPersistence />
      <SettingsRuntime />
      <LibraryCacheWarmer />
      {uiReady ? <PermissionRequests /> : null}
      {uiReady ? <PlayerEngine /> : null}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <BottomSheetModalProvider>
          <ThemeProvider value={navTheme}>
            <AppLockGate>
              {THEME_CONFIG.settings.applyToSystemBars ? (
                <StatusBar style={theme.statusBarStyle} animated />
              ) : null}
              {uiReady ? <AnimatedSplashOverlay /> : null}
              <AppErrorBoundary>
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="index" />
                  <Stack.Screen name="(tabs)" />
                  <Stack.Screen name="settings" />
                  <Stack.Screen name="search" />
                  <Stack.Screen name="folders/[id]" />
                  <Stack.Screen name="smart-lists/[id]" />
                  <Stack.Screen name="playlists/[id]" />
                  <Stack.Screen name="albums/[artist]/[album]" />
                  <Stack.Screen name="artists/[name]" />
                  <Stack.Screen name="player" options={{ presentation: 'modal' }} />
                  <Stack.Screen name="videos/[id]" options={{ presentation: 'fullScreenModal' }} />
                </Stack>
              </AppErrorBoundary>
              <LoadingOverlay visible={!uiReady} label="Preparing your library…" />
              <ScanProgressModal />
              <SortSheetHost />
              <TrackSheetHost />
              <DebugOverlay />
            </AppLockGate>
          </ThemeProvider>
        </BottomSheetModalProvider>
      </GestureHandlerRootView>
    </>
  );
}