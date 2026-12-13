import { settingsScreen } from '@/components/settings/route-factories';

/** Text, motion and interaction preferences (spec §4.12). */
export default settingsScreen({
  title: 'Accessibility',
  subtitle: 'Text, motion and interaction preferences',
  route: '/settings/accessibility',
  section: 'accessibility',
});
