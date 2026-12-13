import { Image, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

import { PressableScale } from './pressable-scale';

type AppLogoProps = {
  /** Hide the wordmark, e.g. on narrow screens. */
  compact?: boolean;
  onPress?: () => void;
};

/** Brand mark used at the far start of the top bar. */
export function AppLogo({ compact = false, onPress }: AppLogoProps) {
  const content = (
    <View style={styles.row}>
      <Image
        source={require('@/assets/images/icon-purple.jpg')}
        style={styles.mark}
        resizeMode="cover"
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
    width: 32,
    height: 32,
    borderRadius: 16,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  wordmark: {
    letterSpacing: 0.2,
  },
});
