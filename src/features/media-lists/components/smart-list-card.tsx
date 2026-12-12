import { HeartIcon } from '@solar-icons/react-native/linear/heart';
import { MenuDotsIcon } from '@solar-icons/react-native/linear/menu-dots';
import { MusicNoteIcon } from '@solar-icons/react-native/linear/music-note';
import { StarsIcon } from '@solar-icons/react-native/linear/stars';
import { VideoLibraryIcon } from '@solar-icons/react-native/linear/video-library';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { GlassView, IconButton, MediaArtwork, PressableScale, ThemedIcon } from '@/components/ui';
import type { AppIcon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { IconSize, Radius } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';
import { withAlpha } from '@/utils/color';

import { selectArtwork } from '../services';
import type { MediaItem, MediaListContext, SmartList } from '../types';

function iconForList(list: SmartList): AppIcon {
  if (list.id === 'favorites') return HeartIcon;
  if (list.mediaTypes.includes('video') && !list.mediaTypes.includes('music')) return VideoLibraryIcon;
  if (list.mediaTypes.includes('music') && !list.mediaTypes.includes('video')) return MusicNoteIcon;
  return StarsIcon;
}

function countLabel(list: SmartList, count: number): string {
  const noun = list.mediaTypes.includes('video')
    ? list.mediaTypes.includes('music')
      ? 'items'
      : 'videos'
    : 'songs';
  return `${count} ${noun}`;
}

/** Compact total runtime: "45m", "1h 20m", or "" when nothing has a duration. */
function totalDurationLabel(items: MediaItem[]): string {
  const totalMs = items.reduce((sum, item) => sum + Math.max(0, item.durationMs), 0);
  if (totalMs <= 0) return '';
  const totalMinutes = Math.round(totalMs / 60000);
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
}

function descriptionForList(list: SmartList): string | undefined {
  if (list.description) return list.description;
  if (list.id === 'favorites') return 'Your liked items';
  return undefined;
}

type SmartListCardProps = {
  list: SmartList;
  items: MediaItem[];
  context: MediaListContext;
  hidden?: boolean;
  onPress: () => void;
  /** Opens the list options. Shown in the card where the chevron used to sit. */
  onMorePress?: () => void;
};

/**
 * Horizontal smart-list card (new-design.md §4.5): 152dp tall, 116dp
 * thumbnail, 42dp icon container, title/description/meta, chevron.
 * Never stores its own media rows — items are evaluated by the caller.
 */
export function SmartListCard({
  list,
  items,
  context,
  hidden = false,
  onPress,
  onMorePress,
}: SmartListCardProps) {
  const theme = useTheme();
  const artwork = selectArtwork(items, context, list.artworkUri, 4);
  const icon = iconForList(list);
  const showCollage = !artwork.primaryUri && artwork.collageUris.length > 1;
  const count = countLabel(list, items.length);
  const duration = totalDurationLabel(items);
  const description = descriptionForList(list);
  const meta = [count, duration, hidden ? 'Hidden' : ''].filter(Boolean).join(' · ');

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Open ${list.name}, ${count}`}
      onPress={onPress}
      style={styles.press}>
      <GlassView style={styles.card}>
        <View style={styles.thumbWrap}>
          {showCollage ? (
            <View style={styles.collage}>
              {artwork.collageUris.slice(0, 4).map((uri, index) => (
                <MediaArtwork
                  key={`${uri}-${index}`}
                  uri={uri}
                  size={58}
                  radius={0}
                  fallbackIcon={icon}
                  style={styles.collageTile}
                />
              ))}
            </View>
          ) : (
            <MediaArtwork
              uri={artwork.primaryUri}
              size={116}
              radius={18}
              fallbackIcon={icon}
              style={styles.primaryArtwork}
            />
          )}
          {list.isPinned ? (
            <View style={[styles.pinBadge, { backgroundColor: withAlpha(theme.tint, 0.92) }]}>
              <ThemedIcon icon={StarsIcon} size={14} color="#FFFFFF" />
            </View>
          ) : null}
          {!list.isSystem ? (
            <View style={[styles.customBadge, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
              <ThemedText type="metadata" themeColor="textSecondary">
                Custom
              </ThemedText>
            </View>
          ) : null}
        </View>

        <View style={styles.copy}>
          <View style={styles.titleRow}>
            <View
              style={[styles.iconBadge, { backgroundColor: withAlpha(theme.primary, 0.16) }]}>
              <ThemedIcon icon={icon} size={21} color="tint" />
            </View>
            <ThemedText type="callout" numberOfLines={2} style={styles.name}>
              {list.name}
            </ThemedText>
          </View>
          {description ? (
            <ThemedText type="bodySmall" themeColor="textSecondary" numberOfLines={2}>
              {description}
            </ThemedText>
          ) : null}
          <ThemedText type="metadata" themeColor="textMuted" numberOfLines={1}>
            {meta}
          </ThemedText>
        </View>

        {onMorePress ? (
          <IconButton
            icon={MenuDotsIcon}
            accessibilityLabel={`Options for ${list.name}`}
            size={44}
            iconSize={IconSize.action}
            variant="plain"
            onPress={onMorePress}
          />
        ) : null}
      </GlassView>
    </PressableScale>
  );
}

const THUMB_SIZE = 116;

const styles = StyleSheet.create({
  press: {
    flex: 1,
    minWidth: 0,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 152,
    padding: 10,
    borderRadius: 24,
    borderCurve: 'continuous',
    gap: Spacing.md,
  },
  thumbWrap: {
    position: 'relative',
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: 18,
    overflow: 'hidden',
    flexShrink: 0,
  },
  primaryArtwork: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
  },
  collage: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: THUMB_SIZE,
    height: THUMB_SIZE,
  },
  collageTile: {
    width: '50%',
    height: '50%',
  },
  pinBadge: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
    width: 24,
    height: 24,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customBadge: {
    position: 'absolute',
    left: Spacing.sm,
    bottom: Spacing.sm,
    paddingHorizontal: Spacing.one,
    paddingVertical: Spacing.half,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: 6,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  name: {
    flexShrink: 1,
  },
});
