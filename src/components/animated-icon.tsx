import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, Keyframe } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useMotionEnabled } from '@/features/settings/hooks/use-motion';
import { useTheme } from '@/hooks/use-theme';

// Short brand flourish only; the native splash hides on layout, so this no
// longer adds a fixed 600 ms to startup (fix-list M4).
const DURATION = 180;

const SPLASH_MARK_DARK = require('@/assets/images/transparent/white.png');
const SPLASH_MARK_LIGHT = require('@/assets/images/transparent/black.png');

export function AnimatedSplashOverlay() {
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const [animate, setAnimate] = useState(false);
  const [visible, setVisible] = useState(true);

  if (!visible) return null;

  const splashKeyframe = new Keyframe({
    0: {
      transform: [{ scale: 1 }],
      opacity: 1,
    },
    20: {
      opacity: 1,
    },
    70: {
      opacity: 0,
      easing: Easing.elastic(0.7),
    },
    100: {
      opacity: 0,
      transform: [{ scale: 1 }],
      easing: Easing.elastic(0.7),
    },
  });

  const image = (
    <Image style={styles.image} source={theme.isDark ? SPLASH_MARK_DARK : SPLASH_MARK_LIGHT} contentFit="contain" />
  );

  if (!motionEnabled) {
    return (
      <View
        onLayout={() => {
          SplashScreen.hideAsync().finally(() => setVisible(false));
        }}
        style={[styles.splashOverlay, { backgroundColor: theme.tint }]}>
        {image}
      </View>
    );
  }

  return animate ? (
    <Animated.View
      entering={splashKeyframe.duration(DURATION).withCallback((finished) => {
        'worklet';
        if (finished) {
          scheduleOnRN(setVisible, false);
        }
      })}
      style={[styles.splashOverlay, { backgroundColor: theme.tint }]}>
      {image}
    </Animated.View>
  ) : (
    <View
      onLayout={() => {
        SplashScreen.hideAsync().finally(() => {
          setAnimate(true);
        });
      }}
      style={[styles.splashOverlay, { backgroundColor: theme.tint }]}>
      {image}
    </View>
  );
}

const styles = StyleSheet.create({
  image: {
    width: 76,
    height: 76,
  },
  splashOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
});
