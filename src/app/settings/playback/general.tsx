// Playback general screen is already registered by route-factories.
// This file is retained so the route is reachable from settings search.
import { settingsScreen } from '@/components/settings/route-factories';

export default settingsScreen({
  title: 'General playback',
  subtitle: 'Speed, resume and history',
  route: '/settings/playback/general',
  section: 'playback',
});
