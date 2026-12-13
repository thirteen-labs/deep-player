import { router } from 'expo-router';
import { UserRoundedIcon } from '@solar-icons/react-native/linear/user-rounded';
import { useWindowDimensions, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { IconSize } from '@/constants/typography';

import { AppLogo } from './app-logo';
import { ThemedIcon } from './themed-icon';

/** Settings tab header: logo on the far start, account icon on the far end. */
export function ProfileTopBar() {
  const { width } = useWindowDimensions();
  const compact = width < 560;

  return (
    <View style={styles.bar} accessible accessibilityLabel="Settings">
      <AppLogo compact={compact} onPress={() => router.push('/folders')} />
      <View style={styles.spacer} />
      <ThemedIcon icon={UserRoundedIcon} size={IconSize.lg} color="tint" />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  spacer: {
    flex: 1,
  },
});
