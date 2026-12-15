import { AltArrowDownIcon } from '@solar-icons/react-native/linear/alt-arrow-down';
import { AltArrowUpIcon } from '@solar-icons/react-native/linear/alt-arrow-up';
import type { PropsWithChildren, ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedIcon } from '@/components/ui/themed-icon';
import { Spacing } from '@/constants/theme';
import { IconSize } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';

export interface SettingsSectionProps {
  title?: string;
  description?: string;
  footer?: ReactNode;
  /** Turns the heading into an accessibility-labeled expand/collapse toggle. */
  collapsible?: boolean;
  collapsed?: boolean;
  onToggle?: () => void;
  /** Short count shown next to a collapsible heading. */
  badge?: string;
}

/** Group related settings. */
export function SettingsSection({
  title,
  description,
  footer,
  collapsible = false,
  collapsed = false,
  onToggle,
  badge,
  children,
}: PropsWithChildren<SettingsSectionProps>) {
  const theme = useTheme();
  const expandable = collapsible && Boolean(onToggle);
  const hideChildren = expandable && collapsed;

  const heading = (
    <ThemedText
      type="eyebrow"
      themeColor="textSecondary"
      accessibilityRole="header"
      style={expandable ? undefined : styles.title}>
      {title}
    </ThemedText>
  );

  return (
    <View style={styles.container}>
      {title ? (
        expandable ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${collapsed ? 'Expand' : 'Collapse'} ${title}`}
            accessibilityState={{ expanded: !collapsed }}
            onPress={onToggle}
            style={styles.heading}>
            {heading}
            {badge ? (
              <ThemedText type="footnote" themeColor="textMuted" style={styles.badge}>
                {badge}
              </ThemedText>
            ) : null}
            <View style={styles.spacer} />
            <ThemedIcon
              icon={collapsed ? AltArrowDownIcon : AltArrowUpIcon}
              size={IconSize.sm}
              color="textSecondary"
            />
          </Pressable>
        ) : (
          heading
        )
      ) : null}
      {description ? (
        <ThemedText type="caption" themeColor="textSecondary" style={styles.description}>
          {description}
        </ThemedText>
      ) : null}
      {hideChildren ? null : (
        <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          {children}
        </View>
      )}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.sm, marginVertical: Spacing.sm },
  title: { paddingHorizontal: Spacing.base },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 44,
    paddingHorizontal: Spacing.base,
  },
  badge: { marginLeft: Spacing.xs },
  spacer: { flex: 1 },
  description: { paddingHorizontal: Spacing.base },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, overflow: 'hidden' },
  footer: { paddingHorizontal: Spacing.base },
});
