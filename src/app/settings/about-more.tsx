import Constants from 'expo-constants';
import { InfoCircleIcon } from '@solar-icons/react-native/linear/info-circle';
import { SettingsIcon } from '@solar-icons/react-native/linear/settings';

import { AppButton, InfoRow, Screen, SectionCard, TopBar } from '@/components/ui';
import { env } from '@/config/env';
import { openAppSettings } from '@/lib/permissions';

export default function AboutMoreScreen() {
  return (
    <Screen header={<TopBar title="About & more" showBack />}>
      <SectionCard title="About" icon={InfoCircleIcon} iconSize={18}>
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
      </SectionCard>

      <SectionCard title="More" icon={SettingsIcon} iconSize={18}>
        <AppButton
          label="System settings"
          icon={SettingsIcon}
          variant="ghost"
          size="small"
          onPress={() => void openAppSettings()}
        />
      </SectionCard>
    </Screen>
  );
}
