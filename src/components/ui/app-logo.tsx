import { Image, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { PressableScale } from './pressable-scale';

const MARK_DARK = require('@/assets/images/transparent/white.png');
const MARK_LIGHT = require('@/assets/images/transparent/black.png');

type AppLogoProps = {
  /** Hide the wordmark, e.g. on narrow screens. */
  compact?: boolean;
  onPress?: () => void;
};

/** Brand mark used at the far start of the top bar. */
export function AppLogo({ compact = false, onPress }: AppLogoProps) {
  const theme = useTheme();
  const content = (
    <View style={styles.row}>
      <Image
        source={theme.isDark ? MARK_DARK : MARK_LIGHT}
        style={styles.mark}
        resizeMode="contain"
        accessibilityLabel="Deep Player"
      />
      {!compact ? (
        <ThemedText type="label" style={styles.wordmark}>
          Deep Player
        </ThemedText>
      ) : null}
    </View>
  );

  return onPress ? (
    <PressableScale accessibilityRole="button" accessibilityLabel="Deep Player library" onPress={onPress} style={styles.tap}>
      {content}
    </PressableScale>
  ) : (
    content
  );
}

const styles = StyleSheet.create({
  tap: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: 999,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flexShrink: 0,
  },
  mark: {
    width: 28,
    height: 28,
  },
  wordmark: {
    letterSpacing: 0.2,
  },
});
