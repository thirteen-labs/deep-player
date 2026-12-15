import { useMemo, useState } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatTime } from '@/utils/format';
import { withAlpha } from '@/utils/color';

type ScrubberProps = {
  currentTime: number;
  duration: number;
  onSeek: (seconds: number) => void;
  /** Show current / total time labels below the track. Defaults to true. */
  showTimes?: boolean;
  /** Use high-contrast colors for overlays on top of video. */
  variant?: 'default' | 'overlay';
};

/** Tap-to-seek progress bar with time labels. */
export function Scrubber({
  currentTime,
  duration,
  onSeek,
  showTimes = true,
  variant = 'default',
}: ScrubberProps) {
  const overlay = variant === 'overlay';
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const percent = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  const tap = useMemo(
    () =>
      Gesture.Tap()
        .runOnJS(true)
        .onEnd(({ x }) => {
          if (width > 0 && duration > 0) {
            onSeek((Math.max(0, x) / width) * duration);
          }
        }),
    [duration, onSeek, width],
  );

  const seekBy = (seconds: number) => {
    if (duration > 0) {
      onSeek(Math.min(duration, Math.max(0, currentTime + seconds)));
    }
  };

  return (
    <GestureDetector gesture={tap}>
      <Pressable
        accessibilityRole="adjustable"
        accessibilityLabel="Playback position"
        accessibilityValue={{
          min: 0,
          max: Math.round(duration),
          now: Math.round(currentTime),
          text: `${formatTime(currentTime)} of ${formatTime(duration)}`,
        }}
        accessibilityState={{ disabled: duration <= 0 }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'increment') seekBy(5);
          if (event.nativeEvent.actionName === 'decrement') seekBy(-5);
        }}
        style={styles.track}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        <View
          style={[
            styles.bar,
            {
              backgroundColor: overlay
                ? withAlpha(theme.text, 0.28)
                : theme.backgroundSelected,
            },
          ]}>
          <View
            style={[
              styles.fill,
              { width: `${percent * 100}%`, backgroundColor: overlay ? theme.accent : theme.tint },
            ]}
          />
          <View
            style={[
              styles.thumb,
              {
                left: `${percent * 100}%`,
                transform: [{ translateX: percent <= 0 ? 0 : percent >= 1 ? -12 : -6 }],
                backgroundColor: overlay ? theme.accent : theme.tint,
              },
            ]}
          />
        </View>
        {showTimes ? (
          <View style={styles.times}>
            <ThemedText
              type="numeric"
              themeColor="textSecondary"
              style={overlay && { color: theme.text }}
              selectable>
              {formatTime(currentTime)}
            </ThemedText>
            <ThemedText
              type="numeric"
              themeColor="textSecondary"
              style={overlay && { color: theme.text }}
              selectable>
              {duration > 0 ? formatTime(duration) : '—'}
            </ThemedText>
          </View>
        ) : null}
      </Pressable>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    minHeight: 44,
    justifyContent: 'center',
  },
  // Spec progress (new-design.md §10): 4dp track, 12dp thumb. The bar does
  // not clip so the thumb can overflow its edges; the fill is short enough
  // that its own rounding reads fine inside the track.
  bar: {
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    width: '100%',
  },
  fill: {
    height: '100%',
    borderRadius: 2,
  },
  thumb: {
    position: 'absolute',
    top: -4,
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  times: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: Spacing.two,
  },
});
