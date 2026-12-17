import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { PropsWithChildren } from 'react';
import { StyleSheet, View, ViewStyle, StyleProp } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { withAlpha } from '@/utils/color';

type Props = PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
  /** Blur applied to the background image; useful for artwork backdrops. */
  backdropBlur?: number;
  /**
   * Explicit top→bottom gradient ramp (e.g. the player background tokens,
   * new-design.md §2.2). Ignored while a themed background image is shown,
   * where the image scrim takes over.
   */
  gradientColors?: readonly [string, string, ...string[]];
  /**
   * Height of an unpainted (transparent) region at the bottom of the screen,
   * used behind the floating tab bar / mini player so content shows through.
   */
  bottomCutout?: number;
}>;

export function ScreenBackground({
  children,
  style,
  backdropBlur,
  gradientColors,
  bottomCutout = 0,
}: Props) {
  const theme = useTheme();
  const background = theme.playerBackground ?? theme.background;
  const cutoutStyle = bottomCutout > 0 ? { bottom: bottomCutout } : undefined;

  return (
    <View style={[styles.container, style]}>
      <View style={[StyleSheet.absoluteFill, cutoutStyle, { backgroundColor: background }]}>
        {theme.backgroundImage ? (
          <Image
            source={{ uri: theme.backgroundImage }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={300}
            cachePolicy="memory-disk"
            blurRadius={backdropBlur}
          />
        ) : null}
        <LinearGradient
          colors={
            theme.backgroundImage
              ? theme.isDark
                ? [
                    withAlpha(background, 0.15),
                    withAlpha(background, 0.35),
                    withAlpha(background, 0.8),
                  ]
                : [
                    withAlpha(background, 0.1),
                    withAlpha(background, 0.25),
                    withAlpha(background, 0.85),
                  ]
              : (gradientColors ?? [theme.surface, background])
          }
          locations={
            theme.backgroundImage ? [0, 0.45, 1] : gradientColors ? [0, 0.55, 1] : [0, 0.7]
          }
          style={StyleSheet.absoluteFill}
        />
      </View>
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
});
