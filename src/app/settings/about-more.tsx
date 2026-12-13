import Constants from 'expo-constants';
import { InfoCircleIcon } from '@solar-icons/react-native/linear/info-circle';
import { SettingsIcon } from '@solar-icons/react-native/linear/settings';

import { AppButton, InfoRow, Screen, TopBar } from '@/components/ui';
import { SettingsHeader, SettingsSection } from '@/components/settings';
import { env } from '@/config/env';
import { openAppSettings } from '@/lib/permissions';
import { openSettingsSearch } from '@/features/settings/ui/navigation';

export default function AboutMoreScreen() {
  return (
    <Screen header={<TopBar showBack showSearch onSearchPress={openSettingsSearch} />}>
      <SettingsHeader title="About & more" subtitle="Version and build information" />

      <SettingsSection title="About">
        <InfoRow label="Name" value="Deep Player" icon={InfoCircleIcon} iconSize={20} />
        <InfoRow
          label="Version"
          value={Constants.expoConfig?.version ?? '—'}
          valueColor="textSecondary"
          icon={SettingsIcon}
          iconSize={20}
        />
        <InfoRow label="Environment" value={env.appEnv} valueColor="textSecondary" icon={SettingsIcon} iconSize={20} />
        <InfoRow
          label="Icons"
          subtitle="Solar Icons by 480 Design (CC BY 4.0) · Iconoir"
          icon={InfoCircleIcon}
          iconSize={20}
        />
      </SettingsSection>

      <SettingsSection title="More">
        <AppButton
          label="System settings"
          icon={SettingsIcon}
          variant="ghost"
          size="small"
          onPress={() => void openAppSettings()}
        />
      </SettingsSection>
    </Screen>
  );
}
