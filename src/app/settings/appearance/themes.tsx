import { SettingsPreview } from '@/components/settings';
import { settingsScreen } from '@/components/settings/route-factories';
import { ThemePicker } from '@/components/theme-picker';

export default settingsScreen({
  title: 'Themes',
  subtitle: 'Choose a catalog theme and appearance mode',
  route: '/settings/appearance/themes',
  section: 'appearance',
  children: (
    <>
      <SettingsPreview />
      <ThemePicker />
    </>
  ),
});
