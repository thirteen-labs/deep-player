import { settingsScreen } from '@/components/settings/route-factories';

export default settingsScreen({
  title: 'Background playback',
  subtitle: 'Background audio and notification controls',
  route: '/settings/playback/background',
  section: 'playback',
});
