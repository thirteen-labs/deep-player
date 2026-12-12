import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Spacing } from '@/constants/theme';
import { Radius } from '@/constants/typography';
import { useMotionEnabled } from '@/features/settings/hooks/use-motion';
import { useTheme } from '@/hooks/use-theme';

type SkeletonProps = {
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
};

/** Pulsing surface block (new-design.md §16 loading placeholders). */
export function Skeleton({ width = '100%', height = 16, radius = Radius.sm, style }: SkeletonProps) {
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const opacity = useSharedValue(0.55);

  useEffect(() => {
    if (!motionEnabled) {
      opacity.value = 0.75;
      return;
    }
    opacity.value = withRepeat(withTiming(1, { duration: 900 }), -1, true);
    return () => cancelAnimation(opacity);
  }, [motionEnabled, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.block,
        { width, height, borderRadius: radius, backgroundColor: theme.surfaceSecondary },
        animatedStyle,
        style,
      ]}
    />
  );
}

/** 16:9 video thumbnail + title/meta lines (new-design.md §8.3/§16). */
export function VideoCardSkeleton() {
  return (
    <View style={styles.videoCard} accessible={false} importantForAccessibility="no-hide-descendants">
      <Skeleton height={undefined} radius={Radius.lg} style={styles.videoThumb} />
      <Skeleton width="85%" height={14} />
      <Skeleton width="55%" height={12} />
    </View>
  );
}

/** 52dp artwork song row placeholder (new-design.md §7.4/§16). */
export function SongRowSkeleton() {
  return (
    <View style={styles.songRow} accessible={false} importantForAccessibility="no-hide-descendants">
      <Skeleton width={52} height={52} radius={10} />
      <View style={styles.songCopy}>
        <Skeleton width="70%" height={14} />
        <Skeleton width="45%" height={12} />
      </View>
    </View>
  );
}

/** Horizontal smart-list card placeholder (new-design.md §4.5/§16). */
export function SmartListCardSkeleton() {
  return (
    <View
      style={styles.smartListCard}
      accessible={false}
      importantForAccessibility="no-hide-descendants">
      <Skeleton width={116} height={116} radius={18} />
      <View style={styles.songCopy}>
        <Skeleton width="65%" height={16} />
        <Skeleton width="85%" height={13} />
        <Skeleton width="50%" height={12} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    overflow: 'hidden',
  },
  videoCard: {
    gap: 6,
  },
  videoThumb: {
    width: '100%',
    aspectRatio: 16 / 9,
  },
  songRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 68,
  },
  songCopy: {
    flex: 1,
    gap: Spacing.one,
  },
  smartListCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 136,
    padding: 10,
  },
});
