import { router, usePathname } from 'expo-router';
import { PlayIcon } from '@solar-icons/react-native/linear/play';
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSettingsStore } from '@/features/settings/store/settings.store';
import { useScreenBottomInset } from '@/hooks/use-screen-bottom-inset';
import { useTheme } from '@/hooks/use-theme';
import { useDbStore } from '@/lib/db/store';
import { Spacing } from '@/constants/theme';
import { getLatestContinueItem } from '@/utils/continue';

import { IconButton } from './ui';

/**
 * Bottom-right shortcut that resumes the most recent unfinished video.
 * Rendered once by the tab layout so it stays available on every main screen,
 * except the Videos tab and video player, where the dedicated Continue
 * Watching rail (new-design.md §8.4) already offers the same resume action.
 */
export function ContinueWatchingFab() {
  const theme = useTheme();
  const bottomInset = useScreenBottomInset();
  const tracks = useDbStore((s) => s.publicTracks);
  const positions = useDbStore((s) => s.playbackPositions);
  const lastPlayedAt = useDbStore((s) => s.lastPlayedAt);
  const isLoaded = useDbStore((s) => s.isLoaded);
  const load = useDbStore((s) => s.load);
  const hideRecent = useSettingsStore((s) => s.settings.privacy.hideRecentMedia);
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoaded) void load();
  }, [isLoaded, load]);

  const resumeItem = useMemo(
    () => getLatestContinueItem(tracks, positions, lastPlayedAt, 'video'),
    [tracks, positions, lastPlayedAt],
  );

  if (hideRecent || !resumeItem || pathname.startsWith('/videos')) return null;

  return (
    <View style={[styles.container, { bottom: bottomInset, right: Spacing.three }]} pointerEvents="box-none">
      <IconButton
        icon={PlayIcon}
        accessibilityLabel={`Continue watching ${resumeItem.track.title || 'video'}`}
        size={60}
        iconSize={26}
        variant="primary"
        style={[
          styles.button,
          {
            borderColor: theme.glassBorder,
            shadowColor: theme.tint,
          },
        ]}
        onPress={() => router.push(`/videos/${encodeURIComponent(resumeItem.track.id)}`)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
  },
  button: {
    borderWidth: 1,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
});
