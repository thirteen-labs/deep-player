import { AppIconPicker } from '@/components/app-icon-picker';
import { FontSizePicker } from '@/components/font-size-picker';
import { ListLayoutPicker } from '@/components/list-layout-picker';
import { ThemePicker } from '@/components/theme-picker';
import { Screen, TopBar } from '@/components/ui';
import { SettingsHeader } from '@/components/settings';
import { openSettingsSearch } from '@/features/settings/ui/navigation';

export default function AppearanceSettingsScreen() {
  return (
    <Screen header={<TopBar showBack showSearch onSearchPress={openSettingsSearch} />}>
      <SettingsHeader title="Appearance" subtitle="Theme, font size, layout and app icon" />
      <ThemePicker />
      <FontSizePicker />
      <ListLayoutPicker />
      <AppIconPicker />
    </Screen>
  );
}
