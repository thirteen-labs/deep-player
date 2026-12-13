import type { AlternateAppIcons } from 'expo-alternate-app-icons';

export const DEFAULT_APP_ICON_SOURCE = require('@/assets/images/transparent/slate.png');

/**
 * Alternate app icons configured in app.json. Names must stay in sync with the
 * `expo-alternate-app-icons` plugin config.
 */
export const APP_ICONS = [
  {
    name: 'IconPurple',
    label: 'Purple',
    source: require('@/assets/images/icons/purple.png'),
  },
  {
    name: 'IconGreen',
    label: 'Green',
    source: require('@/assets/images/icons/green.png'),
  },
  {
    name: 'IconSunset',
    label: 'Sunset',
    source: require('@/assets/images/icons/orange.png'),
  },
  {
    name: 'IconRed',
    label: 'Red',
    source: require('@/assets/images/icons/red.png'),
  },
  {
    name: 'IconBlue',
    label: 'Blue',
    source: require('@/assets/images/icons/blue.png'),
  },
  {
    name: 'IconAurora',
    label: 'Aurora',
    source: require('@/assets/images/icons/lime.png'),
  },
  {
    name: 'IconBlack',
    label: 'Black',
    source: require('@/assets/images/icons/white.png'),
  },
  {
    name: 'IconLime',
    label: 'Lime',
    source: require('@/assets/images/icons/yellow.png'),
  },
] as const;

export type AppIconName = AlternateAppIcons;
