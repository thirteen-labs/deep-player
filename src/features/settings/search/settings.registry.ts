/**
 * Global settings search registry (spec §8).
 * EVERY searchable setting registers here. Search works completely offline.
 */
export type SettingType =
  | 'boolean'
  | 'number'
  | 'slider'
  | 'enum'
  | 'string'
  | 'color'
  | 'action'
  | 'equalizer';

export interface SettingSearchEntry {
  id: string;
  title: string;
  description: string;
  keywords: string[];
  category: string;
  route: string;
  type: SettingType;
}

/* ---- Routes (Expo Router, app/(tabs)+settings → /settings/...) ---- */
export const SETTINGS_ROUTES = {
  home: '/settings',
  search: '/settings/search',
  playbackGeneral: '/settings/playback/general',
  playbackInterruptions: '/settings/playback/interruptions',
  playbackBackground: '/settings/playback/background',
  videoDisplay: '/settings/video/display',
  videoGestures: '/settings/video/gestures',
  videoSubtitles: '/settings/video/subtitles',
  videoAdvanced: '/settings/video/advanced',
  audio: '/settings/audio',
  audioEqualizer: '/settings/audio/equalizer',
  audioEffects: '/settings/audio/effects',
  audioOutput: '/settings/audio/output',
  foldersScanning: '/settings/folders/scanning',
  foldersSmart: '/settings/folders/smart-folders',
  foldersExclusions: '/settings/folders/exclusions',
  foldersOrganization: '/settings/folders/organization',
  appearanceThemes: '/settings/appearance/themes',
  appearanceColors: '/settings/appearance/colors',
  appearanceInterface: '/settings/appearance/interface',
  appearancePlayer: '/settings/appearance/player',
  storageCache: '/settings/storage/cache',
  storageDatabase: '/settings/storage/database',
  storageBackup: '/settings/storage/backup',
  privacyAppLock: '/settings/privacy/app-lock',
  notifications: '/settings/notifications',
  accessibility: '/settings/accessibility',
  advancedEngine: '/settings/advanced/engine',
  advancedPerformance: '/settings/advanced/performance',
  advancedDiagnostics: '/settings/advanced/diagnostics',
  advancedDeveloper: '/settings/advanced/developer',
  about: '/settings/about',
} as const;

type Entry = SettingSearchEntry;

const e = (
  id: string,
  title: string,
  description: string,
  category: string,
  route: string,
  type: SettingType,
  keywords: string[] = [],
): Entry => ({ id, title, description, keywords, category, route, type });

const PB = 'Playback';
const VID = 'Video';
const AUD = 'Audio';
const FOL = 'Folders & Organization';
const APP = 'Appearance';
const PLY = 'Player';
const STR = 'Storage & Backup';
const PRI = 'Privacy & Security';
const NOT = 'Notifications';
const ACC = 'Accessibility';
const ADV = 'Advanced';

export const SETTINGS_REGISTRY: SettingSearchEntry[] = [
  /* ---- 4.1 General playback ---- */
  e('playback.autoPlayNext', 'Autoplay next', 'Autoplay next item', PB, SETTINGS_ROUTES.playbackGeneral, 'boolean', ['auto play', 'next', 'continuous']),
  e('playback.rememberPosition', 'Remember position', 'Resume position', PB, SETTINGS_ROUTES.playbackGeneral, 'boolean', ['resume', 'position', 'bookmark']),
  e('playback.resumeBehavior', 'Resume behavior', 'Resume mode', PB, SETTINGS_ROUTES.playbackGeneral, 'enum', ['always', 'ask', 'never']),
  e('playback.defaultSpeed', 'Default speed', '0.25-4.0', PB, SETTINGS_ROUTES.playbackGeneral, 'slider', ['speed', 'rate', 'tempo']),
  e('playback.speedMemory', 'Speed memory', 'Speed memory', PB, SETTINGS_ROUTES.playbackGeneral, 'enum', ['global', 'per-media']),
  e('playback.keepScreenAwake', 'Keep screen awake', 'Keep awake', PB, SETTINGS_ROUTES.playbackGeneral, 'enum', ['awake', 'screen', 'sleep']),
  e('playback.sleepTimerDefault', 'Sleep timer default', '0-180 min', PB, SETTINGS_ROUTES.playbackGeneral, 'number', ['sleep', 'timer']),
  e('playback.playbackHistory', 'Playback history', 'History', PB, SETTINGS_ROUTES.playbackGeneral, 'boolean', ['history', 'recent']),
  e('playback.autoStopAfterCurrent', 'Auto-stop after current', 'Auto-stop', PB, SETTINGS_ROUTES.playbackGeneral, 'boolean', ['stop']),
  e('playback.orientation', 'Orientation', 'Orientation', PB, SETTINGS_ROUTES.playbackGeneral, 'enum', ['auto', 'portrait', 'landscape', 'locked']),
  e('playback.audioFocus', 'Audio focus', 'Focus', PB, SETTINGS_ROUTES.playbackInterruptions, 'enum', ['focus', 'automatic', 'strict']),

  /* ---- 4.2 Interruptions and background ---- */
  e('playback.continueAfterInterruption', 'Continue after interruption', 'Resume after interruption', PB, SETTINGS_ROUTES.playbackInterruptions, 'boolean', ['interruption', 'resume']),
  e('playback.pauseOnCall', 'Pause on call', 'Pause on call', PB, SETTINGS_ROUTES.playbackInterruptions, 'boolean', ['call', 'pause']),
  e('playback.duckOnInterruption', 'Duck on interruption', 'Duck volume', PB, SETTINGS_ROUTES.playbackInterruptions, 'boolean', ['duck', 'volume', 'interruption']),
  e('playback.backgroundAudio', 'Background audio', 'Background audio', PB, SETTINGS_ROUTES.playbackBackground, 'boolean', ['background', 'audio']),
  e('playback.backgroundVideoAudio', 'Background video audio', 'Video audio in background', PB, SETTINGS_ROUTES.playbackBackground, 'boolean', ['background', 'video', 'audio']),
  e('playback.notificationControls', 'Notification controls', 'Notification controls', PB, SETTINGS_ROUTES.playbackBackground, 'boolean', ['notification', 'controls']),

  /* ---- 4.3 Video ---- */
  e('video.decoder', 'Decoder', 'Decoder', VID, SETTINGS_ROUTES.videoAdvanced, 'enum', ['auto', 'hardware', 'software']),
  e('video.aspectRatio', 'Aspect ratio', 'Aspect ratio', VID, SETTINGS_ROUTES.videoDisplay, 'enum', ['fit', 'fill', 'crop', 'stretch']),
  e('video.orientation', 'Video orientation', 'Orientation', VID, SETTINGS_ROUTES.videoDisplay, 'enum', ['auto', 'portrait', 'landscape']),
  e('video.fullscreenOnPlay', 'Fullscreen on play', 'Fullscreen on play', VID, SETTINGS_ROUTES.videoDisplay, 'boolean', ['fullscreen']),
  e('video.autoHideControls', 'Auto-hide controls', '1000-15000 ms', VID, SETTINGS_ROUTES.videoDisplay, 'slider', ['hide', 'controls']),
  e('video.brightnessGestures', 'Brightness gestures', 'Brightness', VID, SETTINGS_ROUTES.videoGestures, 'boolean', ['brightness', 'gesture']),
  e('video.volumeGestures', 'Volume gestures', 'Volume', VID, SETTINGS_ROUTES.videoGestures, 'boolean', ['volume', 'gesture']),
  e('video.seekGestures', 'Seek gestures', 'Seek', VID, SETTINGS_ROUTES.videoGestures, 'boolean', ['seek', 'gesture']),
  e('video.doubleTapSeek', 'Double-tap seek', '5/10/15/30/60 s', VID, SETTINGS_ROUTES.videoGestures, 'enum', ['double tap', 'seek']),
  e('video.pipEnabled', 'Picture-in-Picture', 'PiP', VID, SETTINGS_ROUTES.videoDisplay, 'boolean', ['pip', 'picture in picture']),
  e('video.frameRateMode', 'Frame-rate mode', 'Frame rate', VID, SETTINGS_ROUTES.videoAdvanced, 'enum', ['original', 'display', 'auto']),
  e('video.hardwareAcceleration', 'Hardware acceleration', 'Hardware accel', VID, SETTINGS_ROUTES.videoAdvanced, 'boolean', ['hardware', 'acceleration']),
  e('video.zoomMode', 'Zoom mode', 'Zoom', VID, SETTINGS_ROUTES.videoDisplay, 'enum', ['fit', 'fill', 'zoom']),
  e('video.rotationLock', 'Rotation lock', 'Rotation lock', VID, SETTINGS_ROUTES.videoDisplay, 'boolean', ['rotation', 'lock']),
  e('video.showStatusBar', 'Show status bar', 'Status bar', VID, SETTINGS_ROUTES.videoDisplay, 'boolean', ['status bar']),
  e('video.showNavigationBar', 'Show navigation bar', 'Nav bar', VID, SETTINGS_ROUTES.videoDisplay, 'boolean', ['navigation bar']),

  /* ---- 4.4 Subtitles ---- */
  e('video.subtitles.enabled', 'Subtitles', 'Subtitles', VID, SETTINGS_ROUTES.videoSubtitles, 'boolean', ['captions', 'subtitles', 'srt']),
  e('video.subtitles.autoLoad', 'Auto-load subtitles', 'Auto-load', VID, SETTINGS_ROUTES.videoSubtitles, 'boolean', ['captions', 'srt', 'subtitle', 'auto load']),
  e('video.subtitles.preferredLanguage', 'Subtitle language', 'Language', VID, SETTINGS_ROUTES.videoSubtitles, 'enum', ['language', 'captions']),
  e('video.subtitles.fontSize', 'Subtitle font size', '50-200%', VID, SETTINGS_ROUTES.videoSubtitles, 'slider', ['font', 'size', 'text']),
  e('video.subtitles.textColor', 'Subtitle text color', 'Text color', VID, SETTINGS_ROUTES.videoSubtitles, 'color', ['color', 'text']),
  e('video.subtitles.backgroundOpacity', 'Subtitle background opacity', '0-100%', VID, SETTINGS_ROUTES.videoSubtitles, 'slider', ['opacity', 'background']),
  e('video.subtitles.bold', 'Bold subtitles', 'Bold', VID, SETTINGS_ROUTES.videoSubtitles, 'boolean', ['bold']),
  e('video.subtitles.outline', 'Subtitle outline', 'Outline', VID, SETTINGS_ROUTES.videoSubtitles, 'boolean', ['outline']),
  e('video.subtitles.verticalOffset', 'Subtitle vertical offset', '-100 to 100', VID, SETTINGS_ROUTES.videoSubtitles, 'slider', ['offset', 'position']),
  e('video.subtitles.syncOffset', 'Subtitle synchronization', '-10000 to 10000 ms', VID, SETTINGS_ROUTES.videoSubtitles, 'slider', ['sync', 'timing', 'offset']),

  /* ---- 4.5 Audio ---- */
  e('audio.defaultSpeed', 'Audio default speed', '0.25-4.0', AUD, SETTINGS_ROUTES.audio, 'slider', ['speed']),
  e('audio.gapless', 'Gapless playback', 'Gapless', AUD, SETTINGS_ROUTES.audio, 'boolean', ['gapless']),
  e('audio.crossfadeEnabled', 'Crossfade', 'Crossfade', AUD, SETTINGS_ROUTES.audioEffects, 'boolean', ['crossfade']),
  e('audio.crossfadeDuration', 'Crossfade duration', '0-12 s', AUD, SETTINGS_ROUTES.audioEffects, 'slider', ['crossfade', 'duration']),
  e('audio.replayGain', 'ReplayGain', 'ReplayGain', AUD, SETTINGS_ROUTES.audioOutput, 'boolean', ['replaygain', 'normalize']),
  e('audio.volumeNormalization', 'Volume normalization', 'Normalize', AUD, SETTINGS_ROUTES.audioOutput, 'boolean', ['normalization', 'volume']),
  e('audio.monoAudio', 'Mono audio', 'Mono', AUD, SETTINGS_ROUTES.audioOutput, 'boolean', ['mono']),
  e('audio.balance', 'Balance', '-1 to 1', AUD, SETTINGS_ROUTES.audioOutput, 'slider', ['balance', 'stereo']),
  e('audio.fadeOnPause', 'Fade on pause', 'Fade', AUD, SETTINGS_ROUTES.audioEffects, 'boolean', ['fade', 'pause']),
  e('audio.visualizerEnabled', 'Visualizer', 'Visualizer', AUD, SETTINGS_ROUTES.audioEffects, 'boolean', ['visualizer']),
  e('audio.equalizerEnabled', 'Equalizer', 'Equalizer', AUD, SETTINGS_ROUTES.audioEqualizer, 'boolean', ['equalizer', 'eq']),
  e('audio.equalizerPreset', 'Equalizer preset', 'Preset', AUD, SETTINGS_ROUTES.audioEqualizer, 'enum', ['preset', 'equalizer']),
  e('audio.equalizerBands', 'Equalizer bands', '-12 to +12 dB', AUD, SETTINGS_ROUTES.audioEqualizer, 'equalizer', ['bands', 'eq']),
  e('audio.bassBoost', 'Bass boost', '0-100', AUD, SETTINGS_ROUTES.audioEffects, 'slider', ['bass']),
  e('audio.virtualizer', 'Virtualizer', '0-100', AUD, SETTINGS_ROUTES.audioEffects, 'slider', ['virtualizer', 'surround']),

  /* ---- 4.6 Folders and organization ---- */
  e('folders.autoScan', 'Auto scan', 'Auto-scan', FOL, SETTINGS_ROUTES.foldersScanning, 'boolean', ['scan']),
  e('folders.scanOnStartup', 'Scan on startup', 'Startup scan', FOL, SETTINGS_ROUTES.foldersScanning, 'boolean', ['startup', 'scan']),
  e('folders.backgroundScan', 'Background scan', 'Background scan', FOL, SETTINGS_ROUTES.foldersScanning, 'boolean', ['background', 'scan']),
  e('folders.includeHidden', 'Include hidden', 'Hidden files', FOL, SETTINGS_ROUTES.foldersScanning, 'boolean', ['hidden']),
  e('folders.showEmpty', 'Show empty', 'Empty folders', FOL, SETTINGS_ROUTES.foldersOrganization, 'boolean', ['empty']),
  e('folders.detectDuplicates', 'Detect duplicates', 'Duplicates', FOL, SETTINGS_ROUTES.foldersScanning, 'boolean', ['duplicates']),
  e('folders.generateThumbnails', 'Generate thumbnails', 'Thumbnails', FOL, SETTINGS_ROUTES.foldersScanning, 'boolean', ['thumbnails']),
  e('folders.thumbnailQuality', 'Thumbnail quality', 'Quality', FOL, SETTINGS_ROUTES.foldersScanning, 'enum', ['low', 'medium', 'high']),
  e('folders.sortBy', 'Sort by', 'Sort by', FOL, SETTINGS_ROUTES.foldersOrganization, 'enum', ['name', 'date', 'size', 'duration']),
  e('folders.sortOrder', 'Sort order', 'Sort order', FOL, SETTINGS_ROUTES.foldersOrganization, 'enum', ['ascending', 'descending']),
  e('folders.smartFolders', 'Smart folders', 'Smart folders', FOL, SETTINGS_ROUTES.foldersSmart, 'enum', ['both', 'manual', 'automatic']),
  e('folders.uncertainMatches', 'Uncertain matches', 'Uncertain matches', FOL, SETTINGS_ROUTES.foldersSmart, 'enum', ['suggest', 'ignore']),
  e('folders.autoMerge', 'Auto merge', 'Auto-merge', FOL, SETTINGS_ROUTES.foldersSmart, 'boolean', ['merge']),
  e('folders.rememberRejectedMatches', 'Remember rejected matches', 'Rejected matches', FOL, SETTINGS_ROUTES.foldersSmart, 'boolean', ['rejected', 'remember']),
  e('folders.seasonDetection', 'Season detection', 'Seasons', FOL, SETTINGS_ROUTES.foldersSmart, 'boolean', ['season']),
  e('folders.episodeDetection', 'Episode detection', 'Episodes', FOL, SETTINGS_ROUTES.foldersSmart, 'boolean', ['episode']),
  e('folders.autoMatchThreshold', 'Auto-match threshold', '0-100', FOL, SETTINGS_ROUTES.foldersSmart, 'slider', ['threshold', 'confidence']),
  e('folders.suggestionThreshold', 'Suggestion threshold', '0-100', FOL, SETTINGS_ROUTES.foldersSmart, 'slider', ['threshold', 'confidence']),
  e('folders.longVideoMinutes', 'Long video length', 'Long video minutes', FOL, SETTINGS_ROUTES.foldersOrganization, 'slider', ['long', 'duration', 'videos']),

  /* ---- 4.7 Appearance ---- */
  e('appearance.mode', 'Appearance mode', 'Mode', APP, SETTINGS_ROUTES.appearanceThemes, 'enum', ['dark mode', 'light', 'theme']),
  e('appearance.themeId', 'App theme', 'Theme', APP, SETTINGS_ROUTES.appearanceThemes, 'string', ['color', 'dark mode', 'style', 'theme']),
  e('appearance.accentColor', 'Accent color', 'Accent', APP, SETTINGS_ROUTES.appearanceColors, 'color', ['color', 'accent', 'tint']),
  e('appearance.dynamicColors', 'Dynamic colors', 'Dynamic colors', APP, SETTINGS_ROUTES.appearanceColors, 'boolean', ['dynamic', 'color']),
  e('appearance.dynamicColorSource', 'Dynamic color source', 'Color source', APP, SETTINGS_ROUTES.appearanceColors, 'enum', ['album-art', 'system']),
  e('appearance.backgroundStyle', 'Background style', 'Background', APP, SETTINGS_ROUTES.appearanceColors, 'enum', ['solid', 'gradient', 'glass']),
  e('appearance.blurIntensity', 'Blur intensity', 'Blur', APP, SETTINGS_ROUTES.appearanceInterface, 'enum', ['off', 'low', 'medium', 'high']),
  e('appearance.animations', 'Animations', 'Animations', APP, SETTINGS_ROUTES.appearanceInterface, 'enum', ['full', 'reduced', 'off', 'motion']),
  e('appearance.interfaceDensity', 'Interface density', 'Density', APP, SETTINGS_ROUTES.appearanceInterface, 'enum', ['compact', 'comfortable']),
  e('appearance.fontScale', 'Font scale', 'Font scale', APP, SETTINGS_ROUTES.appearanceInterface, 'slider', ['font', 'size', 'scale', 'text']),
  e('appearance.thumbnailShape', 'Thumbnail shape', 'Thumbnail shape', APP, SETTINGS_ROUTES.appearanceInterface, 'enum', ['rounded', 'square']),
  e('appearance.navigationStyle', 'Navigation style', 'Nav style', APP, SETTINGS_ROUTES.appearanceInterface, 'enum', ['compact', 'standard']),
  e('appearance.wallpaperEnabled', 'Wallpaper', 'Wallpaper', APP, SETTINGS_ROUTES.appearanceColors, 'boolean', ['wallpaper']),
  e('appearance.playerArtworkBackground', 'Player artwork background', 'Artwork bg', APP, SETTINGS_ROUTES.appearancePlayer, 'boolean', ['artwork', 'background']),

  /* ---- 4.8 Player customization ---- */
  e('player.miniPlayerEnabled', 'Mini player', 'Mini player', PLY, SETTINGS_ROUTES.appearancePlayer, 'boolean', ['mini', 'player']),
  e('player.showArtwork', 'Show artwork', 'Artwork', PLY, SETTINGS_ROUTES.appearancePlayer, 'boolean', ['artwork']),
  e('player.showVisualizer', 'Show visualizer', 'Visualizer', PLY, SETTINGS_ROUTES.appearancePlayer, 'boolean', ['visualizer']),
  e('player.showLyrics', 'Show lyrics', 'Lyrics', PLY, SETTINGS_ROUTES.appearancePlayer, 'boolean', ['lyrics']),
  e('player.showQueueButton', 'Show queue button', 'Queue button', PLY, SETTINGS_ROUTES.appearancePlayer, 'boolean', ['queue']),
  e('player.controlsStyle', 'Controls style', 'Controls', PLY, SETTINGS_ROUTES.appearancePlayer, 'enum', ['minimal', 'standard', 'expanded']),
  e('player.progressStyle', 'Progress style', 'Progress', PLY, SETTINGS_ROUTES.appearancePlayer, 'enum', ['line', 'waveform']),
  e('player.artworkShape', 'Artwork shape', 'Artwork shape', PLY, SETTINGS_ROUTES.appearancePlayer, 'enum', ['rounded', 'square', 'circle']),
  e('player.fullscreenArtwork', 'Fullscreen artwork', 'Fullscreen', PLY, SETTINGS_ROUTES.appearancePlayer, 'boolean', ['fullscreen', 'artwork']),
  e('player.showTrackMetadata', 'Show track metadata', 'Metadata', PLY, SETTINGS_ROUTES.appearancePlayer, 'boolean', ['metadata']),

  /* ---- 4.9 Storage and backup ---- */
  e('storage.maxCacheSizeMB', 'Max cache size', 'Cache size', STR, SETTINGS_ROUTES.storageCache, 'number', ['cache', 'size']),
  e('storage.autoCleanup', 'Auto cleanup', 'Auto cleanup', STR, SETTINGS_ROUTES.storageCache, 'boolean', ['cleanup', 'cache']),
  e('storage.cleanupThreshold', 'Cleanup threshold', 'Threshold', STR, SETTINGS_ROUTES.storageCache, 'number', ['threshold']),
  e('storage.thumbnailCache', 'Thumbnail cache', 'Thumbnails', STR, SETTINGS_ROUTES.storageCache, 'boolean', ['thumbnail', 'cache']),
  e('storage.subtitleCache', 'Subtitle cache', 'Subtitles', STR, SETTINGS_ROUTES.storageCache, 'boolean', ['subtitle', 'cache']),
  e('storage.backupIncludeAppearance', 'Backup appearance', 'Appearance', STR, SETTINGS_ROUTES.storageBackup, 'boolean', ['backup', 'appearance']),
  e('storage.backupIncludePlayback', 'Backup playback', 'Playback', STR, SETTINGS_ROUTES.storageBackup, 'boolean', ['backup', 'playback']),
  e('storage.backupIncludeFolders', 'Backup folders', 'Folders', STR, SETTINGS_ROUTES.storageBackup, 'boolean', ['backup', 'folders']),
  e('storage.backupIncludePresets', 'Backup presets', 'Presets', STR, SETTINGS_ROUTES.storageBackup, 'boolean', ['backup', 'presets']),

  /* ---- 4.10 Privacy and security ---- */
  e('privacy.appLockEnabled', 'App lock', 'App lock', PRI, SETTINGS_ROUTES.privacyAppLock, 'boolean', ['lock', 'pin', 'biometric']),
  e('privacy.biometricEnabled', 'Biometric', 'Biometric', PRI, SETTINGS_ROUTES.privacyAppLock, 'boolean', ['biometric', 'fingerprint', 'face']),
  e('privacy.clearHistoryOnExit', 'Clear history on exit', 'Clear history', PRI, SETTINGS_ROUTES.privacyAppLock, 'boolean', ['history', 'clear']),
  e('privacy.hideRecentMedia', 'Hide recent media', 'Hide recent', PRI, SETTINGS_ROUTES.privacyAppLock, 'boolean', ['recent', 'hide']),
  e('privacy.hideSensitiveThumbnails', 'Hide sensitive thumbnails', 'Hide thumbnails', PRI, SETTINGS_ROUTES.privacyAppLock, 'boolean', ['sensitive', 'thumbnail']),
  e('privacy.requireAuthForSettings', 'Require auth for settings', 'Auth for settings', PRI, SETTINGS_ROUTES.privacyAppLock, 'boolean', ['auth', 'settings']),

  /* ---- 4.11 Notifications ---- */
  e('notifications.playbackNotification', 'Playback notification', 'Playback notif', NOT, SETTINGS_ROUTES.notifications, 'boolean', ['notification', 'playback']),
  e('notifications.showArtwork', 'Show artwork', 'Artwork', NOT, SETTINGS_ROUTES.notifications, 'boolean', ['artwork']),
  e('notifications.showControls', 'Show controls', 'Controls', NOT, SETTINGS_ROUTES.notifications, 'boolean', ['controls']),
  e('notifications.lockScreenControls', 'Lock screen controls', 'Lock screen', NOT, SETTINGS_ROUTES.notifications, 'boolean', ['lock screen']),
  e('notifications.persistent', 'Persistent', 'Persistent', NOT, SETTINGS_ROUTES.notifications, 'boolean', ['persistent']),
  e('notifications.removeOnStop', 'Remove on stop', 'Remove on stop', NOT, SETTINGS_ROUTES.notifications, 'boolean', ['remove', 'stop']),
  e('notifications.showProgress', 'Show progress', 'Progress', NOT, SETTINGS_ROUTES.notifications, 'boolean', ['progress']),

  /* ---- 4.12 Accessibility ---- */
  e('accessibility.largeText', 'Large text', 'Large text', ACC, SETTINGS_ROUTES.accessibility, 'boolean', ['text', 'large']),
  e('accessibility.highContrast', 'High contrast', 'Contrast', ACC, SETTINGS_ROUTES.accessibility, 'boolean', ['contrast']),
  e('accessibility.reducedMotion', 'Reduced motion', 'Motion', ACC, SETTINGS_ROUTES.accessibility, 'boolean', ['motion', 'reduce']),
  e('accessibility.hapticFeedback', 'Haptic feedback', 'Haptic', ACC, SETTINGS_ROUTES.accessibility, 'boolean', ['haptic', 'vibration']),
  e('accessibility.largeControls', 'Large controls', 'Large controls', ACC, SETTINGS_ROUTES.accessibility, 'boolean', ['controls', 'large']),
  e('accessibility.screenReaderOptimized', 'Screen reader optimized', 'Screen reader', ACC, SETTINGS_ROUTES.accessibility, 'boolean', ['screen reader', 'talkback', 'voiceover']),
  e('accessibility.subtitleAccessibility', 'Subtitle accessibility', 'Subtitles', ACC, SETTINGS_ROUTES.accessibility, 'boolean', ['subtitle']),

  /* ---- 4.13 Advanced ---- */
  e('advanced.debugOverlay', 'Debug overlay', 'Debug', ADV, SETTINGS_ROUTES.advancedDeveloper, 'boolean', ['debug']),
  e('advanced.loggingLevel', 'Logging level', 'Logging', ADV, SETTINGS_ROUTES.advancedDiagnostics, 'enum', ['none', 'error', 'warn', 'debug']),
  e('advanced.enableExperimental', 'Experimental features', 'Experimental', ADV, SETTINGS_ROUTES.advancedDeveloper, 'boolean', ['experimental']),
  e('advanced.collectDiagnostics', 'Collect diagnostics', 'Diagnostics', ADV, SETTINGS_ROUTES.advancedDiagnostics, 'boolean', ['diagnostics']),
  e('advanced.showEngineInfo', 'Show engine info', 'Engine info', ADV, SETTINGS_ROUTES.advancedEngine, 'boolean', ['engine', 'info']),
  e('advanced.forceSoftwareFallback', 'Force software fallback', 'Software fallback', ADV, SETTINGS_ROUTES.advancedEngine, 'boolean', ['software', 'fallback']),
  e('advanced.preloadNextMedia', 'Preload next media', 'Preload', ADV, SETTINGS_ROUTES.advancedPerformance, 'boolean', ['preload', 'next']),
  e('advanced.databaseDiagnostics', 'Database diagnostics', 'DB diagnostics', ADV, SETTINGS_ROUTES.advancedDiagnostics, 'boolean', ['database', 'diagnostics']),
];

/** Fast lookup by id. */
export const SETTINGS_BY_ID: Record<string, SettingSearchEntry> = Object.fromEntries(
  SETTINGS_REGISTRY.map((entry) => [entry.id, entry]),
);
