import type { DeepPlayerSettings } from '../types/settings.types';

const CAPITALIZED_MODES: Record<'light' | 'dark' | 'system', string> = {
  light: 'Light',
  dark: 'Dark',
  system: 'System',
};

/**
 * Short trailing label for a settings category row. Keeps the cinematic list
 * tidy by reporting one live value rather than repeating the long description.
 */
export function categorySummary(
  id: string,
  settings: DeepPlayerSettings,
  themeLabel?: string,
): string {
  switch (id) {
    case 'playback':
      if (settings.playback.resumeBehavior === 'always') return 'Auto-resume';
      if (settings.playback.resumeBehavior === 'ask') return 'Ask to resume';
      return 'From start';
    case 'video':
      return `Aspect ${settings.video.aspectRatio}`;
    case 'audio':
      return settings.audio.equalizerEnabled ? settings.audio.equalizerPreset : 'EQ off';
    case 'folders':
      return settings.folders.autoScan ? 'Auto-scan' : 'Manual scan';
    case 'appearance':
      return themeLabel
        ? `${themeLabel} / ${CAPITALIZED_MODES[settings.appearance.mode]}`
        : CAPITALIZED_MODES[settings.appearance.mode];
    case 'storage':
      return `${settings.storage.maxCacheSizeMB} MB cache`;
    case 'privacy':
      return settings.privacy.appLockEnabled ? 'Locked' : 'Unlocked';
    case 'notifications':
      return settings.notifications.playbackNotification ? 'On' : 'Off';
    case 'accessibility':
      if (settings.accessibility.largeText) return 'Large text';
      if (settings.accessibility.highContrast) return 'High contrast';
      return 'Default';
    case 'advanced':
      return settings.advanced.debugOverlay ? 'Debug on' : 'Standard';
    case 'about':
      return 'v1.0';
    default:
      return '';
  }
}
