import { UserRoundedIcon } from '@solar-icons/react-native/linear/user-rounded';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { IconSize } from '@/constants/typography';

import { ThemedIcon } from './themed-icon';

/** Settings tab header: account icon only. The word lives on the accessibility label. */
export function ProfileTopBar() {
  return (
    <View style={styles.bar} accessible accessibilityLabel="Settings">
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
});
