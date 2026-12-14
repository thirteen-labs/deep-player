/**
 * Enforces privacy.appLockEnabled and privacy.requireAuthForSettings (spec §4.10)
 * plus the private vault lock from spec 0002. Authentication state is per
 * foreground session: backgrounding the app locks it again, so a random app
 * switcher snapshot cannot reopen the library. The vault always requires
 * device authentication on native platforms, even when the app lock is off,
 * and relocks when its route is left.
 */
import * as LocalAuthentication from 'expo-local-authentication';
import { usePathname } from 'expo-router';
import { type PropsWithChildren, useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { registerAppStateHandler, AppStatePhase } from '@/lib/lifecycle/app-state';
import { setVaultUnlocked } from '@/lib/vault/vault-access';
import { usePlayerStore } from '@/stores/player-store';

import { useSettingsStore } from '../store/settings.store';

type AuthScope = 'app' | 'settings' | 'vault';

export function AppLockGate({ children }: PropsWithChildren) {
  const theme = useTheme();
  const hydrated = useSettingsStore((s) => s.hydrated);
  const privacy = useSettingsStore((s) => s.settings.privacy);
  const pathname = usePathname();
  const [appUnlocked, setAppUnlocked] = useState(false);
  const [settingsUnlocked, setSettingsUnlocked] = useState(false);
  const [vaultUnlocked, setVaultUnlockedState] = useState(false);
  const [authFailed, setAuthFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const attempted = useRef<AuthScope | null>(null);
  const inSettings = pathname.startsWith('/settings');
  const inVault =
    pathname === '/settings/private-vault' || pathname.startsWith('/settings/private-vault/');

  const lockVault = useCallback(() => {
    setVaultUnlockedState(false);
    setVaultUnlocked(false);
    // Pending queue items from the vault must not survive the lock. The
    // currently playing track is exempt so it can finish.
    usePlayerStore.getState().pruneVaultQueue();
  }, []);

  const vaultLocked = hydrated && Platform.OS !== 'web' && inVault && !vaultUnlocked;
  const ordinaryLocked =
    hydrated &&
    !inVault &&
    ((privacy.appLockEnabled && !appUnlocked) ||
      (privacy.requireAuthForSettings && inSettings && !settingsUnlocked));
  const locked = vaultLocked || ordinaryLocked;

  const authenticate = useCallback(async (scope: AuthScope) => {
    setBusy(true);
    try {
      // No enrolled biometrics still permits the OS passcode fallback.
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage:
          scope === 'vault' ? 'Unlock vault' : scope === 'settings' ? 'Unlock settings' : 'Unlock Deep Player',
        fallbackLabel: 'Use passcode',
        // Device passcode remains a valid fallback when biometrics are enabled.
        disableDeviceFallback: false,
      });
      if (result.success) {
        setAuthFailed(false);
        if (scope === 'app') setAppUnlocked(true);
        else if (scope === 'settings') setSettingsUnlocked(true);
        else {
          // One device authentication also satisfies the surrounding app and
          // settings scopes for this foreground session.
          setVaultUnlockedState(true);
          setVaultUnlocked(true);
          setSettingsUnlocked(true);
          setAppUnlocked(true);
        }
      } else {
        setAuthFailed(true);
      }
    } catch {
      // Keep the gate visible; the user can retry from the button.
      setAuthFailed(true);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    return registerAppStateHandler(AppStatePhase.appLock, 'app-lock', (state) => {
      if (state === 'active') return;
      setAppUnlocked(false);
      setSettingsUnlocked(false);
      lockVault();
      setAuthFailed(false);
      attempted.current = null;
    });
  }, [hydrated, lockVault]);

  // Turning the lock on must take effect immediately, including in Settings.
  // Defer the reset so React can flush the setting update before re-locking.
  useEffect(() => {
    if (!privacy.appLockEnabled) return;
    void Promise.resolve().then(() => {
      setAppUnlocked(false);
      setSettingsUnlocked(false);
      lockVault();
      setAuthFailed(false);
      attempted.current = null;
    });
  }, [privacy.appLockEnabled, lockVault]);

  // Leaving the vault route relocks it for the next visit.
  useEffect(() => {
    if (!inVault && vaultUnlocked) {
      void Promise.resolve().then(() => lockVault());
    }
  }, [inVault, vaultUnlocked, lockVault]);

  useEffect(() => {
    if (!locked) {
      attempted.current = null;
      void Promise.resolve().then(() => setAuthFailed(false));
      return;
    }
    const scope: AuthScope = vaultLocked ? 'vault' : inSettings ? 'settings' : 'app';
    if (attempted.current === scope) return;
    attempted.current = scope;
    void authenticate(scope);
  }, [locked, vaultLocked, inSettings, authenticate]);

  const activeScope: AuthScope = vaultLocked ? 'vault' : inSettings ? 'settings' : 'app';

  return (
    <View style={styles.root}>
      <View
        importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}
        style={[styles.content, locked && styles.pointerEventsNone]}>
        {children}
      </View>
      {locked ? (
        <View style={[StyleSheet.absoluteFill, styles.gate, { backgroundColor: theme.background }]}>
          <View accessible accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.copy}>
            <ThemedText type="heading" accessibilityRole="header">
              {inVault ? 'Vault is locked' : 'Deep Player is locked'}
            </ThemedText>
            <ThemedText type="bodySmall" themeColor="textSecondary">
              {inVault
                ? 'Authenticate to open your private vault'
                : inSettings
                  ? 'Authenticate to continue in Settings.'
                  : 'Authenticate to open your library.'}
            </ThemedText>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={inVault ? 'Unlock vault' : 'Unlock Deep Player'}
            accessibilityState={{ disabled: busy, busy }}
            disabled={busy}
            onPress={() => void authenticate(activeScope)}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: theme.primary },
              pressed && styles.pressed,
              busy && styles.disabled,
            ]}>
            <ThemedText type="body" themeColor="background">
              {busy ? 'Unlocking…' : authFailed ? 'Try again' : 'Unlock'}
            </ThemedText>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flex: 1 },
  pointerEventsNone: { pointerEvents: 'none' } as const,
  gate: { alignItems: 'center', justifyContent: 'center', gap: Spacing.three, padding: Spacing.five, zIndex: 2000 },
  copy: { alignItems: 'center', gap: Spacing.one },
  button: { marginTop: Spacing.three, minHeight: 44, paddingHorizontal: Spacing.four, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
});
