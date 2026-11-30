import { CapabilityList } from '@/components/settings';
import { settingsScreen } from '@/components/settings/route-factories';

export default settingsScreen({
  title: 'Engine',
  subtitle: 'Capabilities reported by the active playback engine',
  route: '/settings/advanced/engine',
  section: 'advanced',
  children: <CapabilityList />,
});
