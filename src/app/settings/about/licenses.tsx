import { SettingInfo, SimpleSettingsScreen } from '@/components/settings';

export default function LicensesScreen() {
  return (
    <SimpleSettingsScreen title="Licenses" subtitle="Open-source notices for Deep Player dependencies">
      <SettingInfo message="Deep Player is built with Expo, React Native and the packages listed in its project manifest. Their licenses remain with their respective authors." />
      <SettingInfo message="See the dependency licenses shipped with the app build and the source repository for full notices." />
    </SimpleSettingsScreen>
  );
}
