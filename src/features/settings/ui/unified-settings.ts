/**
 * Metadata for the settings landing page. The registry is the source of truth
 * for every ordinary setting; this file only adds navigation grouping and the
 * dedicated screens that need their own interaction model.
 */
import { ClockCircleIcon } from '@solar-icons/react-native/linear/clock-circle';
import { HistoryIcon } from '@solar-icons/react-native/linear/history';
import { InfoCircleIcon } from '@solar-icons/react-native/linear/info-circle';
import { PlayIcon } from '@solar-icons/react-native/linear/play';
import { PlaylistIcon } from '@solar-icons/react-native/linear/playlist';

import type { AppIcon } from '@/components/ui/themed-icon';

import { SETTINGS_REGISTRY } from '../search/settings.registry';
import { SETTINGS_CATEGORIES } from './categories';

export interface SettingsGroup {
  id: string;
  title: string;
  description?: string;
  icon?: AppIcon;
  route: string;
  count: number;
}

/** Player settings are a registry category but not a landing-page category. */
const PLAYER_GROUP = {
  id: 'Player',
  title: 'Player',
  description: 'Player surface customization',
  icon: PlayIcon,
  route: '/settings/appearance/player',
};

const counts = new Map<string, number>();
for (const entry of SETTINGS_REGISTRY) {
  counts.set(entry.category, (counts.get(entry.category) ?? 0) + 1);
}

/** Registry categories in their canonical order, each linking to its own page. */
export const SETTINGS_GROUPS: SettingsGroup[] = Array.from(counts, ([id, count]) => {
  // Registry categories are display titles ("Storage & Backup"); landing
  // categories are slugs ("storage"), so match on the title.
  const category = SETTINGS_CATEGORIES.find(
    (item) => item.title.toLowerCase() === id.toLowerCase(),
  );
  const fallback = id === PLAYER_GROUP.id ? PLAYER_GROUP : undefined;
  return {
    id,
    title: category?.title ?? fallback?.title ?? id,
    description: category?.description ?? fallback?.description,
    icon: category?.icon ?? fallback?.icon,
    route: category?.route ?? fallback?.route ?? '/settings',
    count,
  };
});

export interface SettingsShortcut {
  title: string;
  description: string;
  route: string;
  icon: AppIcon;
  /** Hidden when the device does not support private folders. */
  requiresPrivateFolders?: boolean;
}

/** Dedicated tools and library screens that sit outside the category pages. */
export const SETTINGS_SHORTCUTS: SettingsShortcut[] = [
  {
    title: 'Video playlist',
    description: 'Saved videos',
    route: '/settings/video-playlist',
    icon: PlaylistIcon,
  },
  {
    title: 'Video history',
    description: 'Recently played videos',
    route: '/settings/video-history',
    icon: HistoryIcon,
  },
  {
    title: 'Playtime',
    description: 'Playback statistics',
    route: '/settings/playtime',
    icon: ClockCircleIcon,
  },
  {
    title: 'About & more',
    description: 'Version, licenses and permissions',
    route: '/settings/about-more',
    icon: InfoCircleIcon,
  },
];
