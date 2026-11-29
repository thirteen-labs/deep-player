import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useSetting } from '@/features/settings/hooks/use-setting';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface SettingsPreviewProps {
  compact?: boolean;
}

/** Small live preview used by appearance and theme screens. */
export function SettingsPreview({ compact }: SettingsPreviewProps) {
  const theme = useTheme();
  const [accent] = useSetting<string>('appearance.accentColor');
  const [mode] = useSetting<string>('appearance.mode');
  const [themeId] = useSetting<string>('appearance.themeId');

  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      <View style={styles.topRow}>
        <View style={[styles.art, { backgroundColor: accent ?? theme.accent }]} />
        <View style={styles.labels}>
          <ThemedText type="body">Preview</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {String(mode ?? 'system')} · {String(themeId ?? 'default')}
          </ThemedText>
        </View>
        <View style={[styles.accentDot, { backgroundColor: accent ?? theme.accent }]} />
      </View>
      {!compact ? (
        <View style={styles.bars}>
          <View style={[styles.bar, { backgroundColor: accent ?? theme.accent, width: '72%' }]} />
          <View style={[styles.bar, { backgroundColor: theme.border, width: '45%' }]} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 14, padding: Spacing.three, gap: Spacing.two },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  art: { width: 44, height: 44, borderRadius: 10 },
  labels: { flex: 1, gap: 2 },
  accentDot: { width: 12, height: 12, borderRadius: 6 },
  bars: { gap: Spacing.one },
  bar: { height: 6, borderRadius: 3 },
});
