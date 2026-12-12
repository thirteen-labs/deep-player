export type ThemeMode = 'dark' | 'light';

export type ThemeName =
  | 'midnight'
  | 'ivory'
  | 'arctic'
  | 'lavender'
  | 'forest'
  | 'coral'
  | 'graphite'
  | 'amber';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  primary: string;
  secondary: string;
  textPrimary: string;
  textSecondary: string;
  border: string;
  playerBackground: string;
  tabBarBackground: string;
  overlay: string;
  /**
   * Deep Player design tokens (see new-design.md §2). Optional in the config:
   * `toPalette` in theme.ts derives any missing value from the base colors so
   * alternate themes stay coherent while the default theme is spec-exact.
   */
  backgroundSecondary?: string;
  backgroundElevated?: string;
  surfaceSecondary?: string;
  surfaceTertiary?: string;
  surfaceGlass?: string;
  surfaceInput?: string;
  surfaceSheet?: string;
  primaryLight?: string;
  primaryDark?: string;
  accentBlue?: string;
  accentCyan?: string;
  success?: string;
  danger?: string;
  warning?: string;
  textMuted?: string;
  textDisabled?: string;
  textAccent?: string;
  selectedNavBackground?: string;
  selectedNavBorder?: string;
  gradientPrimaryStart?: string;
  gradientPrimaryEnd?: string;
  playerGradientTop?: string;
  playerGradientMid?: string;
  playerGradientBottom?: string;
  glowGradientStart?: string;
  glowGradientMid?: string;
}

export interface ThemeDefinition {
  id: ThemeName;
  name: string;
  mode: ThemeMode;
  colors: ThemeColors;
}

export interface ThemeSettings {
  defaultTheme: ThemeName;
  allowThemeSwitching: boolean;
  dynamicAlbumArtTheme: boolean;
  persistSelection: boolean;
  applyToSystemBars: boolean;
}

export interface ThemeConfig {
  themes: readonly ThemeDefinition[];
  settings: ThemeSettings;
}

/** Source of truth for every player theme and app-wide theme behavior. */
export const THEME_CONFIG = {
  themes: [
    {
      id: 'midnight',
      name: 'Midnight',
      mode: 'dark',
      colors: {
        // Deep Player cinematic palette (new-design.md §2). This is the spec-exact theme.
        background: '#070711',
        backgroundSecondary: '#0B0B19',
        backgroundElevated: '#111124',
        surface: '#141427',
        surfaceSecondary: '#1B1B32',
        surfaceTertiary: '#22223C',
        surfaceElevated: '#22223C',
        surfaceGlass: 'rgba(25,25,50,0.82)',
        surfaceInput: '#19192E',
        surfaceSheet: '#17172B',
        primary: '#8B35FF',
        primaryLight: '#A75CFF',
        primaryDark: '#5C16D6',
        secondary: '#315BFF',
        accentBlue: '#248BFF',
        accentCyan: '#21C5F5',
        success: '#42D77D',
        danger: '#FF4565',
        warning: '#FFB547',
        textPrimary: '#FFFFFF',
        textSecondary: '#C1BEDA',
        textMuted: '#85839F',
        textDisabled: '#55546D',
        textAccent: '#B58AFF',
        border: '#2A2A4A',
        playerBackground: '#080816',
        tabBarBackground: 'rgba(25,25,50,0.82)',
        overlay: 'rgba(0,0,0,0.55)',
        selectedNavBackground: 'rgba(117,42,255,0.30)',
        selectedNavBorder: 'rgba(165,105,255,0.30)',
        gradientPrimaryStart: '#951BFF',
        gradientPrimaryEnd: '#315BFF',
        playerGradientTop: '#101027',
        playerGradientMid: '#090916',
        playerGradientBottom: '#05050C',
        glowGradientStart: '#8D22FF',
        glowGradientMid: '#5817C9',
      },
    },
    {
      id: 'ivory',
      name: 'Ivory',
      mode: 'light',
      colors: {
        background: '#F4F2ED',
        surface: '#FFFFFF',
        surfaceElevated: '#EAE6DD',
        primary: '#A17C53',
        secondary: '#C19B72',
        textPrimary: '#28241F',
        textSecondary: '#746B60',
        border: '#DED8CE',
        playerBackground: '#F4F2ED',
        tabBarBackground: '#FFFFFF',
        overlay: '#00000055',
      },
    },
    {
      id: 'arctic',
      name: 'Arctic',
      mode: 'dark',
      colors: {
        background: '#071719',
        surface: '#10292D',
        surfaceElevated: '#193A40',
        primary: '#48DDEB',
        secondary: '#8AF0F5',
        textPrimary: '#F0FFFF',
        textSecondary: '#A5D8DD',
        border: '#285056',
        playerBackground: '#071719',
        tabBarBackground: '#0B2023',
        overlay: '#00000099',
      },
    },
    {
      id: 'lavender',
      name: 'Lavender',
      mode: 'light',
      colors: {
        background: '#F6F1FC',
        surface: '#FFFFFF',
        surfaceElevated: '#EDE4F7',
        primary: '#9365CF',
        secondary: '#B58BEA',
        textPrimary: '#2D223A',
        textSecondary: '#786A89',
        border: '#E1D5EF',
        playerBackground: '#F6F1FC',
        tabBarBackground: '#FFFFFF',
        overlay: '#00000055',
      },
    },
    {
      id: 'forest',
      name: 'Forest',
      mode: 'dark',
      colors: {
        background: '#101711',
        surface: '#1B2B20',
        surfaceElevated: '#263A2B',
        primary: '#A6DB75',
        secondary: '#C3ED96',
        textPrimary: '#F2F8EF',
        textSecondary: '#BBD6B2',
        border: '#3D5942',
        playerBackground: '#101711',
        tabBarBackground: '#152019',
        overlay: '#00000099',
      },
    },
    {
      id: 'coral',
      name: 'Coral',
      mode: 'light',
      colors: {
        background: '#FFF5F2',
        surface: '#FFFFFF',
        surfaceElevated: '#FCE7E2',
        primary: '#F06F65',
        secondary: '#F79B8F',
        textPrimary: '#352321',
        textSecondary: '#806663',
        border: '#F0D6D0',
        playerBackground: '#FFF5F2',
        tabBarBackground: '#FFFFFF',
        overlay: '#00000055',
      },
    },
    {
      id: 'graphite',
      name: 'Graphite',
      mode: 'dark',
      colors: {
        background: '#171717',
        surface: '#282828',
        surfaceElevated: '#353535',
        primary: '#E5E5E5',
        secondary: '#AAAAAA',
        textPrimary: '#FFFFFF',
        textSecondary: '#C6C6C6',
        border: '#555555',
        playerBackground: '#171717',
        tabBarBackground: '#202020',
        overlay: '#000000AA',
      },
    },
    {
      id: 'amber',
      name: 'Amber',
      mode: 'dark',
      colors: {
        background: '#17120B',
        surface: '#302315',
        surfaceElevated: '#44321E',
        primary: '#FFB547',
        secondary: '#FFD18A',
        textPrimary: '#FFF8ED',
        textSecondary: '#E9C58E',
        border: '#60462A',
        playerBackground: '#17120B',
        tabBarBackground: '#21190F',
        overlay: '#00000099',
      },
    },
  ],
  settings: {
    defaultTheme: 'midnight',
    allowThemeSwitching: true,
    dynamicAlbumArtTheme: true,
    persistSelection: true,
    applyToSystemBars: true,
  },
} as const satisfies ThemeConfig;

export const THEME_SETTINGS: ThemeSettings = THEME_CONFIG.settings;
