import { settingsScreen } from '@/components/settings/route-factories';
import { AppIconPicker } from '@/components/app-icon-picker';
import { FontSizePicker } from '@/components/font-size-picker';
import { ListLayoutPicker } from '@/components/list-layout-picker';

export default settingsScreen({
  title: 'Interface',
  subtitle: 'Density, motion, text size and layout',
  route: '/settings/appearance/interface',
  section: 'appearance',
  children: (
    <>
      <FontSizePicker />
      <ListLayoutPicker />
      <AppIconPicker />
    </>
  ),
});
