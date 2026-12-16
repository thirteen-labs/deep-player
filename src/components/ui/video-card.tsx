import { HeartIcon } from '@solar-icons/react-native/linear/heart';
import { MenuDotsIcon } from '@solar-icons/react-native/linear/menu-dots';
import { PlayCircleIcon } from '@solar-icons/react-native/linear/play-circle';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { Radius } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';

import { PressableScale } from './pressable-scale';
import { ThemedIcon } from './themed-icon';

type VideoCardProps = {
  title: string;
  thumbnailUri?: string | null;
  durationLabel?: string;
  metaLabel?: string;
  /** Centered play affordance, e.g. in Continue Watching (new-design.md §8.3). */
  showPlayIndicator?: boolean;
  onPress: () => void;
  onMorePress?: () => void;
  /** Optional favorite toggle rendered over the thumbnail's top-left corner. */
  onFavorite?: () => void;
  favorite?: boolean;
  accessibilityLabel?: string;
};

/**
 * Cinematic video grid card (new-design.md §8.3): 16:9 thumbnail that keeps
 * its aspect ratio, duration badge, 16dp radius, title + muted metadata.
 */
export function VideoCard({
  title,
  thumbnailUri,
  durationLabel,
  metaLabel,
  showPlayIndicator = false,
  onPress,
  onMorePress,
  onFavorite,
  favorite = false,
  accessibilityLabel,
}: VideoCardProps) {
  const theme = useTheme();
  const [imageState, setImageState] = useState({ uri: thumbnailUri, failed: false });
  if (imageState.uri !== thumbnailUri) setImageState({ uri: thumbnailUri, failed: false });
  const showThumbnail = Boolean(thumbnailUri) && !imageState.failed;

  return (
    <View style={styles.card}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        onPress={onPress}
        style={styles.press}>
        <View style={styles.thumbWrap}>
          {showThumbnail ? (
            <Image
              source={{ uri: thumbnailUri ?? undefined, width: 640, height: 360 }}
              onError={() => setImageState((state) => ({ ...state, failed: true }))}
              style={styles.thumb}
              contentFit="cover"
              // Grid cells recycle in FlashList; reset on source change so a
              // recycled card never flashes the previous video's thumbnail.
              recyclingKey={thumbnailUri}
              cachePolicy="memory-disk"
              accessible={false}
            />
          ) : (
            <View style={[styles.thumb, { backgroundColor: theme.surfaceSecondary }]} />
          )}
          {showPlayIndicator ? (
            <View style={styles.playBadge} pointerEvents="none">
              <ThemedIcon icon={PlayCircleIcon} size={40} color="#FFFFFF" />
            </View>
          ) : null}
          {durationLabel ? (
            <View style={styles.durationBadge} pointerEvents="none">
              <ThemedText type="navLabel" style={styles.badgeText}>
                {durationLabel}
              </ThemedText>
            </View>
          ) : null}
        </View>
        <View style={styles.copy}>
          <ThemedText type="bodySmall" numberOfLines={2}>
            {title}
          </ThemedText>
          {metaLabel ? (
            <ThemedText type="metadata" themeColor="textMuted" numberOfLines={1}>
              {metaLabel}
            </ThemedText>
          ) : null}
        </View>
      </PressableScale>
      {onFavorite ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            favorite ? `Remove ${title} from favorites` : `Add ${title} to favorites`
          }
          accessibilityState={{ selected: favorite }}
          hitSlop={Spacing.xs}
          onPress={onFavorite}
          style={({ pressed }) => [styles.overlayButton, styles.favorite, pressed && styles.morePressed]}>
          <ThemedIcon
            icon={HeartIcon}
            size={21}
            color={favorite ? theme.danger : '#FFFFFF'}
            fill={favorite ? theme.danger : 'none'}
          />
        </Pressable>
      ) : null}
      {onMorePress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`More actions for ${title}`}
          hitSlop={Spacing.xs}
          onPress={onMorePress}
          style={({ pressed }) => [styles.overlayButton, styles.more, pressed && styles.morePressed]}>
          <ThemedIcon icon={MenuDotsIcon} size={20} color="#FFFFFF" />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'relative',
  },
  press: {
    width: '100%',
  },
  thumbWrap: {
    width: '100%',
    aspectRatio: 16 / 9.5,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    position: 'relative',
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  playBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  durationBadge: {
    position: 'absolute',
    right: Spacing.md,
    bottom: Spacing.md,
    paddingHorizontal: Spacing.one,
    paddingVertical: Spacing.half,
    borderRadius: Radius.sm,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  badgeText: {
    color: '#FFFFFF',
  },
  overlayButton: {
    position: 'absolute',
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  more: {
    top: Spacing.sm,
    right: Spacing.sm,
  },
  morePressed: {
    opacity: 0.65,
  },
  favorite: {
    top: Spacing.sm,
    left: Spacing.sm,
  },
    copy: {
    paddingTop: Spacing.sm,
    gap: Spacing.half,
  },
});
