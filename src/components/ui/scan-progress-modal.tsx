import { CloseIcon } from '@solar-icons/react-native/linear/close';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { IconSize, Radius } from '@/constants/typography';
import { useMotionEnabled } from '@/features/settings/hooks/use-motion';
import { useTheme } from '@/hooks/use-theme';
import { SCAN_PHASE_LABELS } from '@/lib/notifications';
import { useScanProgressStore, type ScanPhase } from '@/stores/scan-progress-store';

import { GlassView } from './glass-view';
import { IconButton } from './icon-button';
import { Loader } from './loader';

const PHASE_LABELS: Record<ScanPhase, string> = SCAN_PHASE_LABELS;

const KIND_LABELS: Record<'all' | 'music' | 'video', string> = {
  all: 'Music & videos',
  music: 'Music',
  video: 'Videos',
};

/**
 * Blends real file counts with stage weights so the bar advances steadily
 * through the quiet native-metadata steps instead of jumping at the end.
 */
function progressFraction(phase: ScanPhase, processed: number, found: number): number {
  const ratio = found > 0 ? Math.min(1, processed / found) : 0;
  switch (phase) {
    case 'searching':
      return 0.06;
    case 'reading':
      return 0.06 + ratio * 0.42;
    case 'tagging':
      return 0.52;
    case 'thumbnails':
      return 0.72;
    case 'saving':
      return 0.9;
    case 'done':
      return 1;
  }
}

/**
 * Global progress card shown while media files are fetched.
 *
 * This is a small floating card above the tab bar, not a modal: the rest of
 * the app stays usable during a scan. Hide only removes the card (the scan
 * keeps running); Cancel stops the scan after the current page.
 */
export function ScanProgressModal() {
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const insets = useSafeAreaInsets();
  const { active, kind, phase, found, processed, dismissed } = useScanProgressStore();
  const requestCancel = useScanProgressStore((s) => s.requestCancel);
  const dismiss = useScanProgressStore((s) => s.dismiss);
  const fillWidth = useSharedValue(0);
  const entrance = useSharedValue(0);

  useEffect(() => {
    if (!active || dismissed) return;
    if (!motionEnabled) {
      cancelAnimation(entrance);
      entrance.value = 1;
      return;
    }
    entrance.value = 0;
    entrance.value = withTiming(1, { duration: 240 });
  }, [active, dismissed, motionEnabled, entrance]);

  const fraction = progressFraction(phase, processed, found);
  const percent = Math.round(fraction * 100);

  useEffect(() => {
    if (!motionEnabled) {
      cancelAnimation(fillWidth);
      fillWidth.value = fraction;
      return;
    }
    fillWidth.value = withTiming(fraction, { duration: 320 });
  }, [fraction, motionEnabled, fillWidth]);

  // Scale from the left edge instead of animating width, so the bar moves on
  // the UI thread without a layout pass per frame.
  const fillStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: Math.max(0.02, fillWidth.value) }],
  }));

  const entranceStyle = useAnimatedStyle(() => ({
    opacity: entrance.value,
    transform: [{ translateY: (1 - entrance.value) * 12 }],
  }));

  if (!active || dismissed) return null;

  const phaseLabel = PHASE_LABELS[phase];
  const kindLabel: string = kind ? KIND_LABELS[kind] : 'Your library';
  const countLabel =
    found > 0 ? `${Math.min(processed, found)} of ${found} files` : 'Looking through your library…';

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.host,
        { bottom: insets.bottom + BottomTabInset + Spacing.sm },
      ]}>
      <Animated.View style={[styles.entrance, entranceStyle]}>
        <GlassView style={[styles.card, { borderColor: theme.glassBorder }]}>
          <View style={styles.mainRow}>
            <Loader size={32} color={theme.tint} trackColor={theme.backgroundSelected} />
            {/*
              The progressbar group holds only the status text and bar: an
              accessible parent collapses its children into one element on
              Android, which can steal presses from nested touchables. The
              Hide and Cancel controls stay outside it.
            */}
            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={`Fetching ${kindLabel}. ${phaseLabel}`}
              accessibilityValue={{
                min: 0,
                max: 100,
                now: percent,
                text: `${percent}%. ${countLabel}`,
              }}
              accessibilityLiveRegion="polite"
              style={styles.textGroup}>
              <ThemedText type="bodySmall" numberOfLines={1}>
                Fetching your files
              </ThemedText>
              <ThemedText
                type="metadata"
                themeColor="textSecondary"
                numberOfLines={1}>
                {`${kindLabel} · ${countLabel}`}
              </ThemedText>
              <View style={styles.trackRow}>
                <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
                  <Animated.View style={[styles.fill, fillStyle]}>
                    <LinearGradient
                      colors={[theme.gradientPrimaryStart, theme.gradientPrimaryEnd]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.fill}
                    />
                  </Animated.View>
                </View>
                <ThemedText type="metadata" themeColor="textMuted">
                  {`${percent}%`}
                </ThemedText>
              </View>
            </View>
            <IconButton
              icon={CloseIcon}
              onPress={dismiss}
              accessibilityLabel="Hide scan progress"
              size={36}
              iconSize={IconSize.smallAction}
            />
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel library scan"
            hitSlop={Spacing.two}
            onPress={requestCancel}
            style={({ pressed }) => [styles.cancel, pressed && styles.cancelPressed]}>
            <ThemedText type="bodySmall" themeColor="textSecondary">
              Cancel scan
            </ThemedText>
          </Pressable>
        </GlassView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    zIndex: 1000,
  },
  entrance: {
    width: '100%',
    maxWidth: 420,
  },
  card: {
    width: '100%',
    borderRadius: Radius.xxl,
    borderWidth: 1,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  textGroup: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.half,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  track: {
    flex: 1,
    height: 6,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  fill: {
    width: '100%',
    height: '100%',
    borderRadius: Radius.pill,
    transformOrigin: 'left',
  },
  cancel: {
    alignSelf: 'flex-end',
    marginTop: Spacing.xs,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Radius.md,
  },
  cancelPressed: {
    opacity: 0.6,
  },
});
