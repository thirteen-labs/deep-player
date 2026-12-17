import { type PropsWithChildren, type ReactNode, type RefObject } from 'react';
import {
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { ScreenBackground } from '@/components/screen-background';
import { MaxContentWidth, MiniPlayerHeight, Spacing } from '@/constants/theme';
import { useScreenBottomInset } from '@/hooks/use-screen-bottom-inset';
import { usePlayerStore } from '@/stores/player-store';

import { ScreenHeader } from './screen-header';

type ScreenProps = PropsWithChildren<{
  /** Page title. When provided a ScreenHeader is rendered automatically. */
  title?: string;
  description?: string;
  /** Right-aligned header action. */
  headerAction?: ReactNode;
  /** Replace the automatic header entirely. */
  header?: ReactNode;
  /** Disable the outer scroll view when the screen contains its own virtualized list. */
  scrollable?: boolean;
  /** Use the device's full width with a minimal (< 8px) outer padding. */
  fullWidth?: boolean;
  contentContainerStyle?: StyleProp<ViewStyle>;
  pageStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  /** Leave the screen background unpainted behind the floating bottom chrome. */
  clearBottomBackground?: boolean;
  /** Ref used by settings screens to scroll to a focused control. */
  scrollRef?: RefObject<ScrollViewInstance | null>;
}>;

/** Themed screen shell with safe-area padding and optional page scrolling. */
export function Screen({
  title,
  description,
  headerAction,
  header,
  children,
  fullWidth = false,
  scrollable = true,
  contentContainerStyle,
  pageStyle,
  style,
  clearBottomBackground = false,
  scrollRef,
}: ScreenProps) {
  const bottomInset = useScreenBottomInset();
  const hasMiniPlayer = usePlayerStore((s) => s.track != null);
  const bottomCutout = clearBottomBackground
    ? bottomInset + (hasMiniPlayer ? MiniPlayerHeight : 0)
    : 0;
  const { width } = useWindowDimensions();
  const compact = width < 560;

  const page = (
    <View
      style={[
        styles.page,
        !scrollable && styles.fillPage,
        fullWidth && styles.fullWidthPage,
        pageStyle,
      ]}>
      {header ??
        (title ? (
          <ScreenHeader title={title} description={description} action={headerAction} />
        ) : null)}
      {children}
    </View>
  );

  if (!scrollable) {
    return (
      <ScreenBackground style={style} bottomCutout={bottomCutout}>
        <View
          style={[
            styles.fillContent,
            {
              paddingBottom: bottomInset,
              paddingHorizontal: fullWidth ? Spacing.one : compact ? Spacing.three : Spacing.four,
            },
            contentContainerStyle,
          ]}>
          {page}
        </View>
      </ScreenBackground>
    );
  }

  return (
    <ScreenBackground style={style} bottomCutout={bottomCutout}>
      <ScrollView
        ref={scrollRef}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.content,
          {
            paddingBottom: bottomInset,
            paddingHorizontal: fullWidth ? Spacing.one : compact ? Spacing.three : Spacing.four,
          },
          contentContainerStyle,
        ]}
        showsVerticalScrollIndicator={false}>
        {page}
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: Spacing.five,
  },
  fillContent: {
    flex: 1,
    paddingTop: Spacing.five,
  },
  page: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.four,
  },
  fillPage: {
    flex: 1,
  },
  fullWidthPage: {
    maxWidth: '100%',
  },
});
