import { HeartIcon } from '@solar-icons/react-native/linear/heart';
import { MenuDotsIcon } from '@solar-icons/react-native/linear/menu-dots';
import { MusicNoteIcon } from '@solar-icons/react-native/linear/music-note';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { IconSize } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';
import type { Track } from '@/lib/db/schema';
import { formatTime } from '@/utils/format';

import { IconButton } from './icon-button';
import { MediaArtwork } from './media-artwork';
import { PressableScale } from './pressable-scale';
import { SelectionBadge } from './selection-badge';
import { ThemedIcon } from './themed-icon';

type TrackRowProps = {
  track: Track;
  index?: number;
  active?: boolean;
  selected?: boolean;
  selectionMode?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  /** Opens the shared track options sheet. */
  onMorePress?: () => void;
  /** Toggles the favorite state; renders the 21dp favorite button when given. */
  onFavorite?: () => void;
  /** Inline status such as a missing file or absent artwork. */
  notice?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * Library song row (new-design.md §7.4): 52dp artwork (10dp radius), title,
 * artist + duration metadata, favorite and more-actions buttons.
 */
export function TrackRow({
  track,
  index,
  active = false,
  selected = false,
  selectionMode = false,
  onPress,
  onLongPress,
  onMorePress,
  onFavorite,
  notice,
  style,
}: TrackRowProps) {
  const theme = useTheme();
  const durationLabel = track.durationMs > 0 ? formatTime(track.durationMs / 1000) : '';
  const subtitle = [track.artist || 'Unknown artist', durationLabel]
    .filter(Boolean)
    .join(' • ');

  return (
    <View
      style={[
        styles.row,
        {
          backgroundColor: selected ? theme.backgroundSelected : active ? theme.backgroundElement : 'transparent',
          borderRadius: Spacing.three,
        },
        style,
      ]}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={selectionMode ? `Select ${track.title}` : `Play ${track.title}`}
        accessibilityHint={!selectionMode && active ? 'Now playing' : undefined}
        accessibilityState={{ selected: selectionMode ? selected : active }}
        accessibilityActions={onLongPress ? [{ name: 'longpress' }] : undefined}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'longpress') onLongPress?.();
        }}
        onPress={onPress}
        onLongPress={onLongPress}
        style={styles.main}>
        {selectionMode ? <SelectionBadge selected={selected} /> : (
          <MediaArtwork uri={track.artworkUri} size={52} radius={10} fallbackIcon={MusicNoteIcon} />
        )}
        <View style={styles.copy}>
          <View style={styles.titleLine}>
            <ThemedText type="bodySmall" numberOfLines={1} themeColor={active ? 'tint' : 'text'} style={styles.title}>
              {index != null ? `${index + 1}. ` : ''}
              {track.title || track.uri}
            </ThemedText>
            {!onFavorite && track.favorite ? (
              <ThemedIcon icon={HeartIcon} size={IconSize.meta} color="tint" fill={theme.tint} />
            ) : null}
          </View>
          <ThemedText type="metadata" themeColor="textSecondary" numberOfLines={1}>
            {subtitle}
          </ThemedText>
          {notice ? (
            <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
              {notice}
            </ThemedText>
          ) : null}
        </View>
      </PressableScale>
      {!selectionMode && onFavorite ? (
        <IconButton
          icon={HeartIcon}
          accessibilityLabel={
            track.favorite
              ? `Remove ${track.title || track.uri} from favorites`
              : `Add ${track.title || track.uri} to favorites`
          }
          size={44}
          iconSize={IconSize.action}
          variant="plain"
          active={track.favorite}
          onPress={onFavorite}
        />
      ) : null}
      {!selectionMode && onMorePress ? (
        <IconButton
          icon={MenuDotsIcon}
          accessibilityLabel={`More options for ${track.title || track.uri}`}
          size={44}
          iconSize={IconSize.md}
          variant="plain"
          onPress={onMorePress}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 68,
    paddingVertical: Spacing.two,
    marginBottom: Spacing.two,
    borderCurve: 'continuous',
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minWidth: 0,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.half,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  title: {
    flexShrink: 1,
  },
});
