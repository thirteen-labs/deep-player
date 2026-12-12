import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetView,
  type BottomSheetBackdropProps,
  type BottomSheetProps,
} from '@gorhom/bottom-sheet';
import { forwardRef, useEffect, useRef, type ComponentRef, type PropsWithChildren } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { Radius } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';
import { withAlpha } from '@/utils/color';

import { ThemedIcon, type AppIcon } from './themed-icon';

type AppBottomSheetProps = PropsWithChildren<
  Pick<
    BottomSheetProps,
    | 'snapPoints'
    | 'index'
    | 'enableDynamicSizing'
    | 'enablePanDownToClose'
    | 'onChange'
    | 'onClose'
  > & {
    title?: string;
    /** Icon shown before the sheet title. */
    icon?: AppIcon;
    /** Wraps the content in a scroll view (needed for long action lists). */
    scrollable?: boolean;
    /** When this value changes the scrollable content jumps back to the top. */
    scrollToTopKey?: string;
    contentStyle?: StyleProp<ViewStyle>;
  }
>;

/**
 * Themed gorhom bottom sheet wrapper.
 *
 * Rendered as a BottomSheetModal (through the root BottomSheetModalProvider)
 * rather than a plain BottomSheet: a modal renders nothing until present()
 * is called, so a closed sheet can never peek out from inside a ScrollView
 * whose height changes as content loads. Open with ref.present() and close
 * with ref.dismiss().
 */
export const AppBottomSheet = forwardRef<
  ComponentRef<typeof BottomSheetModal>,
  AppBottomSheetProps
>(
  function AppBottomSheet(
    {
      children,
      title,
      icon,
      scrollable = false,
      scrollToTopKey,
      snapPoints,
      index = -1,
      // Dynamic sizing only makes sense when no explicit snap points are given.
      enableDynamicSizing = !snapPoints,
      enablePanDownToClose = true,
      onChange,
      onClose,
      contentStyle,
    },
    ref,
  ) {
    const theme = useTheme();
    const scrollRef = useRef<ComponentRef<typeof BottomSheetScrollView>>(null);

    useEffect(() => {
      if (scrollable) scrollRef.current?.scrollTo({ y: 0, animated: false });
    }, [scrollable, scrollToTopKey]);

    const header =
      title || icon ? (
        <View style={styles.header}>
          {icon ? <ThemedIcon icon={icon} size={18} color="tint" /> : null}
          {title ? <ThemedText type="heading">{title}</ThemedText> : null}
        </View>
      ) : null;

    return (
      <BottomSheetModal
        ref={ref}
        snapPoints={snapPoints}
        // A modal only mounts when presented, so the closed index (-1) maps
        // to the first snap point as the presentation target.
        index={index < 0 ? 0 : index}
        enableDynamicSizing={enableDynamicSizing}
        enablePanDownToClose={enablePanDownToClose}
        onChange={onChange}
        onDismiss={onClose}
        backgroundStyle={{
          backgroundColor: theme.surfaceSheet,
          borderTopLeftRadius: Radius.sheet,
          borderTopRightRadius: Radius.sheet,
        }}
        handleComponent={() => (
          <View style={styles.handleTrack}>
            <View
              style={[styles.handle, { backgroundColor: withAlpha(theme.text, 0.35) }]}
            />
          </View>
        )}
        backdropComponent={(props: BottomSheetBackdropProps) => (
          <BottomSheetBackdrop
            {...props}
            appearsOnIndex={0}
            disappearsOnIndex={-1}
            opacity={0.55}
            pressBehavior="close"
          />
        )}>
        {scrollable ? (
          <BottomSheetScrollView
            ref={scrollRef}
            contentContainerStyle={[styles.content, contentStyle]}
            showsVerticalScrollIndicator={false}>
            {header}
            {children}
          </BottomSheetScrollView>
        ) : (
          <BottomSheetView style={[styles.content, contentStyle]}>
            {header}
            {children}
          </BottomSheetView>
        )}
      </BottomSheetModal>
    );
  },
);

const styles = StyleSheet.create({
  content: {
    paddingTop: Spacing.two,
    paddingBottom: Spacing.four,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginBottom: Spacing.one,
  },
  handleTrack: {
    alignItems: 'center',
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
});
