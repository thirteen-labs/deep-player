import { settingsScreen } from '@/components/settings/route-factories';

/** Logging level and diagnostic collection (spec §4.10). */
export default settingsScreen({
  title: 'Diagnostics',
  subtitle: 'Logging and diagnostic collection',
  route: '/settings/advanced/diagnostics',
  section: 'advanced',
});
