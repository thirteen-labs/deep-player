/**
 * Metadata for the settings landing page. The registry is the source of truth
 * for every ordinary setting; this file only adds navigation grouping and the
 * dedicated screens that need their own interaction model.
 */
import { FolderIcon } from '@solar-icons/react-native/linear/folder';
import { HistoryIcon } from '@solar-icons/react-native/linear/history';
import { InfoCircleIcon } from '@solar-icons/react-native/linear/info-circle';
import { LockKeyholeIcon } from '@solar-icons/react-native/linear/lock-keyhole';
import { MusicNoteIcon } from '@solar-icons/react-native/linear/music-note';
import { PaletteIcon } from '@solar-icons/react-native/linear/palette';
import { PlayIcon } from '@solar-icons/react-native/linear/play';
import { PlaylistIcon } from '@solar-icons/react-native/linear/playlist';
import { ServerSquareIcon } from '@solar-icons/react-native/linear/server-square';
import { ShieldKeyholeIcon } from '@solar-icons/react-native/linear/shield-keyhole';
import { VideoLibraryIcon } from '@solar-icons/react-native/linear/video-library';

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
    title: 'Themes & app icon',
    description: 'Theme catalog and launcher icon',
    route: '/settings/appearance/themes',
    icon: PaletteIcon,
  },
  {
    title: 'Equalizer',
    description: '10-band presets and gains',
    route: '/settings/audio/equalizer',
    icon: MusicNoteIcon,
  },
  {
    title: 'Backup & restore',
    description: 'Export or import settings',
    route: '/settings/storage/backup',
    icon: ServerSquareIcon,
  },
  {
    title: 'Database tools',
    description: 'SQLite media database',
    route: '/settings/storage/database',
    icon: ServerSquareIcon,
  },
  {
    title: 'Private vault',
    description: 'Hidden folders behind device lock',
    route: '/settings/private-vault',
    icon: LockKeyholeIcon,
    requiresPrivateFolders: true,
  },
  {
    title: 'App lock details',
    description: 'PIN and biometric preferences',
    route: '/settings/privacy/app-lock',
    icon: ShieldKeyholeIcon,
  },
  {
    title: 'Library & permissions',
    description: 'Scan music and manage file access',
    route: '/settings/legacy/music',
    icon: FolderIcon,
  },
  {
    title: 'Video library',
    description: 'Scan videos and smart lists',
    route: '/settings/legacy/video',
    icon: VideoLibraryIcon,
  },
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
    title: 'About & more',
    description: 'Version, licenses and permissions',
    route: '/settings/about-more',
    icon: InfoCircleIcon,
  },
];
