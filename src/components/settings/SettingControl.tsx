import { router } from 'expo-router';
import type { Ref } from 'react';
import { StyleSheet, View, type ViewInstance } from 'react-native';

import { useSetting } from '@/features/settings/hooks/use-setting';
import { useSettingCapability } from '@/features/settings/hooks/use-setting-capability';
import { getControlConfig, labelForOption } from '@/features/settings/ui/control-config';
import { SETTINGS_BY_ID, SETTINGS_ROUTES } from '@/features/settings/search/settings.registry';
import { useTheme } from '@/hooks/use-theme';
import { Spacing } from '@/constants/theme';

import { SettingColorPicker } from './SettingColorPicker';
import { SettingRow } from './SettingRow';
import { SettingSelector, type SettingSelectorOption } from './SettingSelector';
import { SettingSlider } from './SettingSlider';
import { SettingSwitch } from './SettingSwitch';
import { SettingTextInput } from './SettingTextInput';

export interface SettingControlProps {
  id: string;
  /** Marks a search-result destination with a subtle highlight. */
  focused?: boolean;
  /** Attached to the focused row so the screen can scroll it into view. */
  focusedRef?: Ref<ViewInstance>;
}

/** Renders a registry setting with the correct control, constraints and capability state. */
export function SettingControl({ id, focused, focusedRef }: SettingControlProps) {
  const theme = useTheme();
  const entry = SETTINGS_BY_ID[id];
  const [value, setValue] = useSetting<unknown>(id);
  const capability = useSettingCapability(id);

  if (!entry) return null;

  const supported = capability.supported;
  const config = getControlConfig(id);
  // Switches render the reason separately; other controls include it here.
  const description = supported
    ? entry.description
    : `${entry.description}\n${capability.reason ?? 'Unavailable on this build.'}`;

  /** Enum and text settings with a fixed option list share one selector. */
  const select = (options: readonly (string | number)[]) => {
    const items: SettingSelectorOption[] = options.map((option) => ({
      value: String(option),
      label: labelForOption(config, option),
    }));
    return (
      <SettingSelector
        title={entry.title}
        description={description}
        value={String(value ?? '')}
        options={items}
        disabled={!supported}
        // Keep the stored value type, e.g. the number 10 for a 10 second seek.
        onValueChange={(next) => setValue(options.find((option) => String(option) === next) ?? next)}
      />
    );
  };

  const control = (() => {
    switch (entry.type) {
      case 'boolean':
        return (
          <SettingSwitch
            title={entry.title}
            description={entry.description}
            value={Boolean(value)}
            onValueChange={(next) => setValue(next)}
            settingId={id}
          />
        );

      case 'enum':
      case 'string':
        if (config.options?.length) return select(config.options);
        if (entry.type === 'enum') return null;
        return (
          <SettingTextInput
            title={entry.title}
            description={description}
            value={typeof value === 'string' ? value : ''}
            disabled={!supported}
            onValueChange={setValue}
          />
        );

      case 'number':
      case 'slider':
        return (
          <SettingSlider
            title={entry.title}
            description={description}
            value={typeof value === 'number' ? value : 0}
            minimumValue={config.min ?? 0}
            maximumValue={config.max ?? 100}
            step={config.step}
            formatValue={config.format}
            disabled={!supported}
            onValueChange={(next) => setValue(next)}
          />
        );

      case 'color':
        return (
          <SettingColorPicker
            title={entry.title}
            description={description}
            value={typeof value === 'string' ? value : '#FFFFFF'}
            disabled={!supported}
            onValueChange={setValue}
            presets={config.presets}
          />
        );

      case 'equalizer':
        return (
          <SettingRow
            title={entry.title}
            description={description}
            value="10-band"
            disabled={!supported}
            disabledReason={supported ? undefined : capability.reason}
            onPress={() => router.push(SETTINGS_ROUTES.audioEqualizer as never)}
          />
        );

      case 'action':
        // No handler is wired for generic action entries yet. Render a clearly
        // disabled row instead of an interactive control that does nothing.
        return (
          <SettingRow
            title={entry.title}
            description={description}
            disabled
            disabledReason={supported ? 'Not available on this device.' : capability.reason}
          />
        );

      default:
        return null;
    }
  })();

  if (!control) return null;
  return (
    <View
      ref={focused ? focusedRef : undefined}
      style={[styles.highlightFrame, { borderColor: focused ? theme.accent : 'transparent' }]}>
      {control}
    </View>
  );
}

const styles = StyleSheet.create({
  highlightFrame: { borderWidth: 1, borderRadius: 12, marginHorizontal: Spacing.xs },
});
