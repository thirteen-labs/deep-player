/** Landing-page/category navigation metadata (spec §2–§3). */
import type { AppIcon } from '@/components/ui/themed-icon';
import { BellIcon } from '@solar-icons/react-native/linear/bell';
import { EyeIcon } from '@solar-icons/react-native/linear/eye';
import { FolderIcon } from '@solar-icons/react-native/linear/folder';
import { InfoCircleIcon } from '@solar-icons/react-native/linear/info-circle';
import { MusicNoteIcon } from '@solar-icons/react-native/linear/music-note';
import { PaletteIcon } from '@solar-icons/react-native/linear/palette';
import { PlaybackSpeedIcon } from '@solar-icons/react-native/linear/playback-speed';
import { ServerSquareIcon } from '@solar-icons/react-native/linear/server-square';
import { ShieldKeyholeIcon } from '@solar-icons/react-native/linear/shield-keyhole';
import { SpeedometerMiddleIcon } from '@solar-icons/react-native/linear/speedometer-middle';
import { VideoLibraryIcon } from '@solar-icons/react-native/linear/video-library';
import type { SettingsSection } from '../types/settings.types';

export interface SettingsCategoryLink {
  title: string;
  description: string;
  route: string;
  icon?: AppIcon;
}

export interface SettingsCategoryDefinition {
  id: string;
  title: string;
  description: string;
  route: string;
  section: SettingsSection;
  icon?: AppIcon;
  cards: SettingsCategoryLink[];
}

const card = (title: string, description: string, route: string): SettingsCategoryLink => ({
  title,
  description,
  route,
});

export const SETTINGS_CATEGORIES: SettingsCategoryDefinition[] = [
  {
    id: 'playback',
    title: 'Playback',
    description: 'Playback behavior and interruptions',
    route: '/settings/playback',
    section: 'playback',
    icon: PlaybackSpeedIcon,
    cards: [
      card('General', 'Speed, resume and history', '/settings/playback/general'),
      card('Interruptions', 'Calls, headphones and focus', '/settings/playback/interruptions'),
      card('Background', 'Background and notification playback', '/settings/playback/background'),
    ],
  },
  {
    id: 'video',
    title: 'Video',
    description: 'Display, gestures and subtitles',
    route: '/settings/video',
    section: 'video',
    icon: VideoLibraryIcon,
    cards: [
      card('Display', 'Aspect ratio, zoom and controls', '/settings/video/display'),
      card('Gestures', 'Brightness, volume and seeking', '/settings/video/gestures'),
      card('Subtitles', 'Language, appearance and timing', '/settings/video/subtitles'),
      card('Advanced', 'Decoder and frame-rate options', '/settings/video/advanced'),
      card('Video library', 'Scan videos and view smart lists', '/settings/legacy/video'),
    ],
  },
  {
    id: 'audio',
    title: 'Audio',
    description: 'Equalizer, effects and output',
    route: '/settings/audio',
    section: 'audio',
    icon: MusicNoteIcon,
    cards: [
      card('Equalizer', '10-band presets and gains', '/settings/audio/equalizer'),
      card('Effects', 'Crossfade, bass and visualizer', '/settings/audio/effects'),
      card('Output', 'Gain, balance and normalization', '/settings/audio/output'),
      card('Library & permissions', 'Scan music and manage file access', '/settings/legacy/music'),
    ],
  },
  {
    id: 'folders',
    title: 'Folders & Organization',
    description: 'Scanning and smart folders',
    route: '/settings/folders',
    section: 'folders',
    icon: FolderIcon,
    cards: [
      card('Scanning', 'Auto-scan and thumbnails', '/settings/folders/scanning'),
      card('Smart folders', 'Series, seasons and matching', '/settings/folders/smart-folders'),
      card('Exclusions', 'Paths stored in the media database', '/settings/folders/exclusions'),
      card('Organization', 'Sorting and empty folders', '/settings/folders/organization'),
    ],
  },
  {
    id: 'appearance',
    title: 'Appearance',
    description: 'Themes and interface customization',
    route: '/settings/appearance',
    section: 'appearance',
    icon: PaletteIcon,
    cards: [
      card('Themes', 'Mode and theme catalog', '/settings/appearance/themes'),
      card('Colors', 'Accent and dynamic colors', '/settings/appearance/colors'),
      card('Interface', 'Density, motion and text size', '/settings/appearance/interface'),
      card('Player', 'Player surface customization', '/settings/appearance/player'),
    ],
  },
  {
    id: 'storage',
    title: 'Storage & Backup',
    description: 'Cache and local configuration backup',
    route: '/settings/storage',
    section: 'storage',
    icon: ServerSquareIcon,
    cards: [
      card('Cache', 'Cache limits and cleanup', '/settings/storage/cache'),
      card('Database', 'SQLite media database', '/settings/storage/database'),
      card('Backup', 'Export and import settings', '/settings/storage/backup'),
    ],
  },
  {
    id: 'privacy',
    title: 'Privacy & Security',
    description: 'App lock and private folders',
    route: '/settings/privacy',
    section: 'privacy',
    icon: ShieldKeyholeIcon,
    cards: [
      card('App lock', 'PIN and biometric preferences', '/settings/privacy/app-lock'),
      card('Private vault', 'Hidden folders behind device lock', '/settings/private-vault'),
    ],
  },
  {
    id: 'notifications',
    title: 'Notifications',
    description: 'Background and playback notifications',
    route: '/settings/notifications',
    section: 'notifications',
    icon: BellIcon,
    cards: [],
  },
  {
    id: 'accessibility',
    title: 'Accessibility',
    description: 'Text, motion and accessibility',
    route: '/settings/accessibility',
    section: 'accessibility',
    icon: EyeIcon,
    cards: [],
  },
  {
    id: 'advanced',
    title: 'Advanced',
    description: 'Engine, performance and diagnostics',
    route: '/settings/advanced',
    section: 'advanced',
    icon: SpeedometerMiddleIcon,
    cards: [
      card('Engine', 'Native capability information', '/settings/advanced/engine'),
      card('Performance', 'Preloading and optimization', '/settings/advanced/performance'),
      card('Diagnostics', 'Logging and diagnostics', '/settings/advanced/diagnostics'),
      card('Developer', 'Experimental controls', '/settings/advanced/developer'),
    ],
  },
  {
    id: 'about',
    title: 'About',
    description: 'Version and open-source licenses',
    route: '/settings/about',
    section: 'advanced',
    icon: InfoCircleIcon,
    cards: [
      card('Licenses', 'Open-source notices', '/settings/about/licenses'),
      card('Changelog', 'Release history', '/settings/about/changelog'),
    ],
  },
];

export function categoryForRoute(route: string): SettingsCategoryDefinition | undefined {
  return SETTINGS_CATEGORIES.find((category) => category.route === route);
}
