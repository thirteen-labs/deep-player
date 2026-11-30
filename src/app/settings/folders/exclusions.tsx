import { router } from 'expo-router';

import {
  SettingDivider,
  SettingInfo,
  SettingsCategoryCard,
  SettingsSection,
  SimpleSettingsScreen,
} from '@/components/settings';

export default function FolderExclusionsScreen() {
  return (
    <SimpleSettingsScreen
      title="Exclusions"
      subtitle="Hidden media stays in the SQLite library but is omitted from lists.">
      <SettingsSection title="Manage">
        <SettingsCategoryCard
          title="Hidden tracks"
          description="Review and unhide blacklisted tracks"
          onPress={() => router.push('/settings/hidden' as never)}
        />
        <SettingDivider />
        <SettingsCategoryCard
          title="Library & permissions"
          description="Scan media and manage file access"
          onPress={() => router.push('/settings/legacy/music' as never)}
        />
      </SettingsSection>
      <SettingInfo message="Private folder paths are intentionally excluded from settings backups." />
    </SimpleSettingsScreen>
  );
}
