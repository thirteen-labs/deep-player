import { Platform } from 'react-native';

import {
  THEME_CONFIG,
  type ThemeColors,
  type ThemeDefinition,
  type ThemeMode,
  type ThemeName,
} from '@/constants/theme-config';
import { mixHex, withAlpha } from '@/utils/color';

export { THEME_CONFIG, THEME_SETTINGS } from '@/constants/theme-config';
export type { ThemeColors, ThemeConfig, ThemeDefinition, ThemeMode, ThemeSettings } from '@/constants/theme-config';
export type { ThemeName } from '@/constants/theme-config';

export type ThemePreference = ThemeName;

/** Palette consumed by themed components. Legacy aliases are kept for compatibility. */
export interface ThemePalette extends ThemeColors {
  name: ThemeName;
  label: string;
  mode: ThemeMode;
  isDark: boolean;
  text: string;
  textSecondary: string;
  background: string;
  backgroundElement: string;
  backgroundSelected: string;
  tint: string;
  accent: string;
  border: string;
  glassBackground: string;
  glassBorder: string;
  /** CSS gradient for experimental_backgroundImage */
  gradient: string;
  /** Remote or local image URI for screen background; undefined = no image */
  backgroundImage?: string;
  /** Blur tint for expo-blur */
  blurTint: 'light' | 'dark' | 'systemChromeMaterial' | 'systemMaterialDark' | 'systemMaterialLight';
  statusBarStyle: 'light' | 'dark';
  tabBarBackground: string;
  // Deep Player design tokens (new-design.md §2). Always resolved by toPalette.
  surfacePrimary: string;
  backgroundSecondary: string;
  backgroundElevated: string;
  surfaceSecondary: string;
  surfaceTertiary: string;
  surfaceGlass: string;
  surfaceInput: string;
  surfaceSheet: string;
  primaryLight: string;
  primaryDark: string;
  accentBlue: string;
  accentCyan: string;
  success: string;
  danger: string;
  warning: string;
  textMuted: string;
  textDisabled: string;
  textAccent: string;
  selectedNavBackground: string;
  selectedNavBorder: string;
  gradientPrimaryStart: string;
  gradientPrimaryEnd: string;
  playerGradientTop: string;
  playerGradientMid: string;
  playerGradientBottom: string;
  glowGradientStart: string;
  glowGradientMid: string;
}

function toPalette(definition: ThemeDefinition): ThemePalette {
  const { id, name: label, mode, colors } = definition;
  const isDark = mode === 'dark';
  const { background, surface, surfaceElevated, primary, secondary, textSecondary } = colors;
  const playerBackground = colors.playerBackground;

  // Design-token ladder (new-design.md §2). Themes may pin exact values in the
  // config (the default theme does); everything else is derived here so the
  // palette is always complete.
  const primaryLight = colors.primaryLight ?? mixHex(primary, isDark ? '#FFFFFF' : '#000000', 0.22);
  const primaryDark = colors.primaryDark ?? mixHex(primary, isDark ? '#000000' : '#FFFFFF', 0.3);

  return {
    ...colors,
    name: id,
    label,
    mode,
    isDark,
    text: colors.textPrimary,
    textSecondary,
    background,
    backgroundElement: surface,
    backgroundSelected: surfaceElevated,
    tint: primary,
    accent: secondary,
    border: colors.border,
    glassBackground: withAlpha(isDark ? surfaceElevated : surface, isDark ? 0.82 : 0.72),
    glassBorder: colors.border,
    gradient: `linear-gradient(180deg, ${surfaceElevated} 0%, ${background} 100%)`,
    backgroundImage: undefined,
    blurTint: isDark ? 'systemMaterialDark' : 'systemMaterialLight',
    statusBarStyle: isDark ? 'light' : 'dark',
    tabBarBackground: colors.tabBarBackground,
    surfacePrimary: surface,
    backgroundSecondary: colors.backgroundSecondary ?? mixHex(background, surface, 0.55),
    backgroundElevated: colors.backgroundElevated ?? mixHex(background, surfaceElevated, 0.5),
    surfaceSecondary: colors.surfaceSecondary ?? mixHex(surface, surfaceElevated, 0.5),
    surfaceTertiary: colors.surfaceTertiary ?? surfaceElevated,
    surfaceGlass: colors.surfaceGlass ?? withAlpha(isDark ? surfaceElevated : surface, 0.82),
    surfaceInput: colors.surfaceInput ?? mixHex(surface, background, 0.3),
    surfaceSheet: colors.surfaceSheet ?? surfaceElevated,
    primaryLight,
    primaryDark,
    accentBlue: colors.accentBlue ?? '#248BFF',
    accentCyan: colors.accentCyan ?? '#21C5F5',
    success: colors.success ?? '#42D77D',
    danger: colors.danger ?? '#FF4565',
    warning: colors.warning ?? '#FFB547',
    textMuted: colors.textMuted ?? mixHex(textSecondary, background, 0.35),
    textDisabled: colors.textDisabled ?? mixHex(textSecondary, background, 0.62),
    textAccent: colors.textAccent ?? primaryLight,
    selectedNavBackground: colors.selectedNavBackground ?? withAlpha(primary, 0.3),
    selectedNavBorder: colors.selectedNavBorder ?? withAlpha(primaryLight, 0.3),
    gradientPrimaryStart: colors.gradientPrimaryStart ?? primary,
    gradientPrimaryEnd: colors.gradientPrimaryEnd ?? secondary,
    playerGradientTop:
      colors.playerGradientTop ??
      (isDark ? mixHex(surfaceElevated, playerBackground, 0.45) : surfaceElevated),
    playerGradientMid: colors.playerGradientMid ?? playerBackground,
    playerGradientBottom:
      colors.playerGradientBottom ??
      (isDark ? mixHex(playerBackground, '#000000', 0.4) : background),
    glowGradientStart: colors.glowGradientStart ?? primary,
    glowGradientMid: colors.glowGradientMid ?? primaryDark,
  };
}

export const Themes = Object.fromEntries(
  THEME_CONFIG.themes.map((definition) => [definition.id, toPalette(definition)])
) as Record<ThemeName, ThemePalette>;

export const THEME_NAMES = THEME_CONFIG.themes.map((theme) => theme.id) as ThemeName[];

/** Forces maximum foreground/background contrast without changing theme identity. */
export function withHighContrast(theme: ThemePalette): ThemePalette {
  if (theme.isDark) {
    return {
      ...theme,
      background: '#000000',
      backgroundSecondary: '#000000',
      backgroundElevated: '#101010',
      surface: '#0A0A0A',
      surfacePrimary: '#0A0A0A',
      surfaceSecondary: '#101010',
      surfaceTertiary: '#161616',
      surfaceElevated: '#161616',
      surfaceGlass: 'rgba(0, 0, 0, 0.92)',
      surfaceInput: '#101010',
      surfaceSheet: '#0A0A0A',
      backgroundElement: '#0A0A0A',
      backgroundSelected: '#161616',
      playerBackground: '#000000',
      tabBarBackground: '#000000',
      text: '#FFFFFF',
      textPrimary: '#FFFFFF',
      textSecondary: '#F2F2F2',
      textMuted: '#D9D9D9',
      textDisabled: '#9A9A9A',
      textAccent: '#FFFFFF',
      primary: '#FFFFFF',
      primaryLight: '#FFFFFF',
      primaryDark: '#FFFFFF',
      secondary: '#FFFFFF',
      tint: '#FFFFFF',
      accent: '#FFFFFF',
      border: '#FFFFFF',
      glassBackground: 'rgba(0, 0, 0, 0.92)',
      glassBorder: '#FFFFFF',
      overlay: 'rgba(0, 0, 0, 0.9)',
      selectedNavBackground: 'rgba(255,255,255,0.28)',
      selectedNavBorder: 'rgba(255,255,255,0.5)',
      gradientPrimaryStart: '#FFFFFF',
      gradientPrimaryEnd: '#FFFFFF',
      playerGradientTop: '#000000',
      playerGradientMid: '#000000',
      playerGradientBottom: '#000000',
      glowGradientStart: '#FFFFFF',
      glowGradientMid: '#FFFFFF',
      statusBarStyle: 'light',
    };
  }
  return {
    ...theme,
    background: '#FFFFFF',
    backgroundSecondary: '#FFFFFF',
    backgroundElevated: '#F0F0F0',
    surface: '#F4F4F4',
    surfacePrimary: '#F4F4F4',
    surfaceSecondary: '#EDEDED',
    surfaceTertiary: '#E6E6E6',
    surfaceElevated: '#E6E6E6',
    surfaceGlass: 'rgba(255,255,255,0.94)',
    surfaceInput: '#EDEDED',
    surfaceSheet: '#F4F4F4',
    backgroundElement: '#F4F4F4',
    backgroundSelected: '#E6E6E6',
    playerBackground: '#FFFFFF',
    tabBarBackground: '#FFFFFF',
    text: '#000000',
    textPrimary: '#000000',
    textSecondary: '#1A1A1A',
    textMuted: '#3D3D3D',
    textDisabled: '#6E6E6E',
    textAccent: '#000000',
    primary: '#000000',
    primaryLight: '#000000',
    primaryDark: '#000000',
    secondary: '#000000',
    tint: '#000000',
    accent: '#000000',
    border: '#000000',
    glassBackground: 'rgba(255, 255, 255, 0.94)',
    glassBorder: '#000000',
    overlay: 'rgba(255, 255, 255, 0.9)',
    selectedNavBackground: 'rgba(0,0,0,0.12)',
    selectedNavBorder: 'rgba(0,0,0,0.35)',
    gradientPrimaryStart: '#000000',
    gradientPrimaryEnd: '#000000',
    playerGradientTop: '#FFFFFF',
    playerGradientMid: '#FFFFFF',
    playerGradientBottom: '#FFFFFF',
    glowGradientStart: '#000000',
    glowGradientMid: '#000000',
    statusBarStyle: 'dark',
  };
}

/** Keys usable as ThemedText/ThemedView color props. */
export type ThemeColor =
  | 'text'
  | 'textPrimary'
  | 'background'
  | 'surface'
  | 'surfaceElevated'
  | 'backgroundElement'
  | 'backgroundSelected'
  | 'textSecondary'
  | 'tint'
  | 'primary'
  | 'accent'
  | 'secondary'
  | 'border'
  | 'playerBackground'
  | 'tabBarBackground'
  | 'overlay'
  | 'backgroundSecondary'
  | 'backgroundElevated'
  | 'surfaceSecondary'
  | 'surfaceTertiary'
  | 'surfaceInput'
  | 'surfaceSheet'
  | 'primaryLight'
  | 'primaryDark'
  | 'accentBlue'
  | 'accentCyan'
  | 'success'
  | 'danger'
  | 'warning'
  | 'textMuted'
  | 'textDisabled'
  | 'textAccent';

/** Runtime list of the keys above, for narrowing palette-key vs explicit colors. */
export const THEME_COLOR_KEYS: readonly ThemeColor[] = [
  'text',
  'textPrimary',
  'background',
  'surface',
  'surfaceElevated',
  'backgroundElement',
  'backgroundSelected',
  'textSecondary',
  'tint',
  'primary',
  'accent',
  'secondary',
  'border',
  'playerBackground',
  'tabBarBackground',
  'overlay',
  'backgroundSecondary',
  'backgroundElevated',
  'surfaceSecondary',
  'surfaceTertiary',
  'surfaceInput',
  'surfaceSheet',
  'primaryLight',
  'primaryDark',
  'accentBlue',
  'accentCyan',
  'success',
  'danger',
  'warning',
  'textMuted',
  'textDisabled',
  'textAccent',
];

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
  // Design-spec 4-point scale (new-design.md §2.4): xs 4, sm 8, md 12, base 16,
  // lg 20, xl 24, 2xl 32, 3xl 40, 4xl 48. Legacy keys above are kept for compat;
  // new code should prefer the spec names.
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  twoXl: 32,
  threeXl: 40,
  fourXl: 48,
} as const;

/**
 * Clears the shared floating tab pill on every platform: 72dp pill height
 * (new-design.md §3.3) + 8dp bottom spacing. The safe-area inset is added by
 * `useScreenBottomInset`.
 */
export const BottomTabInset = 80;

/**
 * Height of the compact now-playing bar. Screens that show it keep this strip
 * of the screen background unpainted so it floats over the content behind it.
 * 44dp row + 8dp vertical padding + 4dp gap + 3dp progress track.
 */
export const MiniPlayerHeight = 67;

export const MaxContentWidth = 800;
