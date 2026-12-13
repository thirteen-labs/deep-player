import { clearVideoCacheAsync, setVideoCacheSizeAsync } from 'expo-video';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppButton } from '@/components/ui';
import { SettingsScreen } from '@/components/settings/SettingsScreen';
import { Spacing } from '@/constants/theme';
import { useSettingsStore } from '@/features/settings/store/settings.store';
import { useTheme } from '@/hooks/use-theme';

/** Cache preferences plus an explicit cache-only clear action. */
export default function CacheSettingsScreen() {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);

  const clearCache = async () => {
    const maxMB = Math.max(1, useSettingsStore.getState().settings.storage.maxCacheSizeMB);
    setBusy(true);
    try {
      // The native API clears the LRU cache; media files are untouched.
      await clearVideoCacheAsync();
      await setVideoCacheSizeAsync(maxMB * 1024 * 1024);
      Alert.alert('Cache cleared', 'Cached video was removed. Your media files are untouched.');
    } catch {
      Alert.alert(
        'Could not clear cache',
        'Close any open video player and try again. Your media files were not changed.',
      );
    } finally {
      setBusy(false);
    }
  };

  const confirmClear = () => {
    Alert.alert('Clear video cache?', 'This removes cached video only. It never deletes media files.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: () => void clearCache() },
    ]);
  };

  return (
    <SettingsScreen
      title="Cache"
      subtitle="Cache size, cleanup and cached assets"
      route="/settings/storage/cache"
      section="storage">
      <View style={[styles.card, { borderColor: theme.border }]}>
        <ThemedText type="callout" themeColor="text">
          Clear video cache
        </ThemedText>
        <ThemedText type="footnote" themeColor="textSecondary">
          Removes only the video player cache. Library files and downloads are never deleted. Close
          open videos first.
        </ThemedText>
        <AppButton
          label={busy ? 'Clearing…' : 'Clear cache'}
          accessibilityLabel="Clear video cache"
          variant="primary"
          disabled={busy}
          onPress={confirmClear}
        />
      </View>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: Spacing.base, gap: Spacing.sm },
});
