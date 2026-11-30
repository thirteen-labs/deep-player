import { SettingInfo, SimpleSettingsScreen } from '@/components/settings';

export default function ChangelogScreen() {
  return (
    <SimpleSettingsScreen title="Changelog" subtitle="Release history">
      <SettingInfo title="v1.0" message="Modular settings system with offline search, local backup/import, capability-aware controls and reactive themes." />
    </SimpleSettingsScreen>
  );
}
