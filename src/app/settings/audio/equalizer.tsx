import { EqualizerSettings } from '@/components/settings';
import { settingsScreen } from '@/components/settings/route-factories';

export default settingsScreen({
  title: 'Equalizer',
  subtitle: '10-band equalizer and engine-dependent effects',
  route: '/settings/audio/equalizer',
  section: 'audio',
  children: <EqualizerSettings />,
});
