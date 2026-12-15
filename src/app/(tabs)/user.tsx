import { UnifiedSettingsScreen } from '@/components/settings';

/**
 * The Settings tab is the settings landing page: one row per category, each
 * opening that category page, plus the Extra settings tools below.
 */
export default function UserScreen() {
  return <UnifiedSettingsScreen showBack={false} />;
}
