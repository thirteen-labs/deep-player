import { Image } from 'expo-image';
import { MusicNoteIcon as MusicIcon } from '@solar-icons/react-native/linear/music-note';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedView } from '@/components/themed-view';
import { Radius } from '@/constants/typography';
import { useMotionEnabled } from '@/features/settings/hooks/use-motion';
import { useSettingsStore } from '@/features/settings/store/settings.store';

import { ThemedIcon, type AppIcon } from './themed-icon';

type MediaArtworkProps = {
  uri?: string | null;
  size?: number;
  radius?: number;
  /** Shown when there is no artwork. Defaults to a music note. */
  fallbackIcon?: AppIcon;
  /** Color of the fallback icon. Defaults to textSecondary. */
  fallbackIconColor?: string;
  /** Which corner-radius preference applies. Defaults to list thumbnails. */
  shape?: 'thumbnail' | 'player';
  style?: StyleProp<ViewStyle>;
};

/** Square media artwork with a themed fallback when no image is available. */
export function MediaArtwork({
  uri,
  size = 160,
  radius = Radius.huge,
  fallbackIcon,
  fallbackIconColor = 'textSecondary',
  shape = 'thumbnail',
  style,
}: MediaArtworkProps) {
  const hideSensitive = useSettingsStore((s) => s.settings.privacy.hideSensitiveThumbnails);
  const motionEnabled = useMotionEnabled();
  const thumbnailShape = useSettingsStore((s) => s.settings.appearance.thumbnailShape);
  const playerArtworkShape = useSettingsStore((s) => s.settings.player.artworkShape);
  const shapeSetting = shape === 'player' ? playerArtworkShape : thumbnailShape;
  const effectiveRadius = shapeSetting === 'square' ? 0 : radius;
  const dimension = { width: size, height: size, borderRadius: effectiveRadius };
  const visibleUri = hideSensitive ? null : uri;
  // A broken URI (deleted cached file, bad artwork link) falls back instead of
  // rendering a blank tile. Adjust during render when the source changes so a
  // recycled FlashList cell never inherits the previous track's failure.
  const [imageState, setImageState] = useState({ uri: visibleUri, failed: false });
  if (imageState.uri !== visibleUri) setImageState({ uri: visibleUri, failed: false });
  const showFallback = !visibleUri || imageState.failed;

  return (
    <View style={[styles.artwork, dimension, style]} importantForAccessibility="no-hide-descendants">
      {showFallback ? (
        <ThemedView type="backgroundSelected" style={[styles.fill, styles.fallback]}>
          <ThemedIcon
            icon={fallbackIcon ?? MusicIcon}
            size={Math.round(size * 0.4)}
            color={fallbackIconColor}
          />
        </ThemedView>
      ) : (
        <Image
          source={{ uri: visibleUri ?? undefined, width: size, height: size }}
          onError={() => setImageState((state) => ({ ...state, failed: true }))}
          style={styles.fill}
          contentFit="cover"
          // FlashList recycles cells while scrolling: reset the image view when
          // the source changes so a recycled cell never flashes the previous
          // track's artwork. Memory-disk caching keeps repeat views instant
          // (SDK 58's default cache policy no longer includes memory).
          recyclingKey={visibleUri}
          cachePolicy="memory-disk"
          transition={motionEnabled ? 200 : 0}
          accessible={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  artwork: {
    overflow: 'hidden',
  },
  fill: {
    width: '100%',
    height: '100%',
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
