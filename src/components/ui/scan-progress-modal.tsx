import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { Radius } from '@/constants/typography';
import { useMotionEnabled } from '@/features/settings/hooks/use-motion';
import { useTheme } from '@/hooks/use-theme';
import { useScanProgressStore, type ScanPhase } from '@/stores/scan-progress-store';

import { GlassView } from './glass-view';
import { Loader } from './loader';

const PHASE_LABELS: Record<ScanPhase, string> = {
  searching: 'Searching for files…',
  reading: 'Reading file details…',
  tagging: 'Reading tags and artwork…',
  thumbnails: 'Creating video thumbnails…',
  saving: 'Saving to your library…',
  done: 'Finishing up…',
};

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

/** Global progress card shown while media files are fetched. Dismissible: back/close stops the scan. */
export function ScanProgressModal() {
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const { active, kind, phase, found, processed } = useScanProgressStore();
  const requestCancel = useScanProgressStore((s) => s.requestCancel);
  const fillWidth = useSharedValue(0);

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

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.max(2, fillWidth.value * 100)}%`,
  }));

  const phaseLabel = PHASE_LABELS[phase];
  const kindLabel: string = kind ? KIND_LABELS[kind] : 'Your library';
  const countLabel =
    found > 0 ? `${Math.min(processed, found)} of ${found} files` : 'Looking through your library…';

  return (
    <Modal
      visible={active}
      transparent
      animationType={motionEnabled ? 'fade' : 'none'}
      statusBarTranslucent
      onRequestClose={requestCancel}>
      <View
        pointerEvents="auto"
        style={[styles.backdrop, { backgroundColor: theme.overlay }]}
        accessibilityViewIsModal>
        <GlassView style={[styles.card, { borderColor: theme.glassBorder }]}>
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
            style={styles.content}>
            <Loader size={56} color={theme.tint} trackColor={theme.backgroundSelected} />
              <ThemedText type="subtitle" style={styles.title}>
                Fetching your files
              </ThemedText>
              <ThemedText type="bodySmall" themeColor="textSecondary" style={styles.phase}>
                {phaseLabel}
              </ThemedText>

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

              <View style={styles.metaRow}>
                <ThemedText type="metadata" themeColor="textMuted">
                  {kindLabel}
                </ThemedText>
                <ThemedText type="metadata" themeColor="textMuted">
                  {percent}%
                </ThemedText>
              </View>
              <ThemedText type="metadata" themeColor="textMuted" style={styles.count}>
                {countLabel}
              </ThemedText>
            <ThemedText type="caption" themeColor="textMuted" style={styles.hint}>
              Keep the app open for a moment while we organize your library. Pages already saved
              stay in your library if you cancel.
            </ThemedText>
          </View>
          {/*
            The cancel control sits outside the progressbar group: an
            accessible parent collapses its children into one element on
            Android, which can steal presses from nested touchables.
          */}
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
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: Radius.xxl,
    borderWidth: 1,
    padding: Spacing.four,
  },
  content: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  title: {
    textAlign: 'center',
    marginTop: Spacing.one,
  },
  phase: {
    textAlign: 'center',
  },
  track: {
    width: '100%',
    height: 6,
    borderRadius: Radius.pill,
    overflow: 'hidden',
    marginTop: Spacing.one,
  },
  fill: {
    width: '100%',
    height: '100%',
    borderRadius: Radius.pill,
  },
  metaRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  count: {
    textAlign: 'center',
  },
  hint: {
    textAlign: 'center',
    marginTop: Spacing.one,
  },
  cancel: {
    alignSelf: 'center',
    marginTop: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Radius.md,
  },
  cancelPressed: {
    opacity: 0.6,
  },
});
