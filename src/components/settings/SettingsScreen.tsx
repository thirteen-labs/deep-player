import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import type { ScrollViewInstance, ViewInstance } from 'react-native';

import { TopBar } from '@/components/ui';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { useMotionEnabled } from '@/features/settings/hooks/use-motion';
import { settingsForRoute } from '@/features/settings/search/settings.search';
import { openSettingsSearch } from '@/features/settings/ui/navigation';
import { useSettingsStore } from '@/features/settings/store/settings.store';
import type { SettingsSection as SettingsSectionId } from '@/features/settings/types/settings.types';

import { SettingControlsList } from './SettingControlsList';
import { SettingInfo } from './SettingInfo';
import { SettingsHeader } from './SettingsHeader';
import { SettingsLoading } from './SettingsLoading';
import { SettingsResetAction } from './SettingsResetAction';
import { SettingsSearchBar } from './SettingsSearchBar';
import { SettingsSection } from './SettingsSection';

export interface SettingsScreenProps {
  title: string;
  subtitle?: string;
  /** Registry route used to select which controls to render. */
  route: string;
  /** Section reset by the category reset action. */
  section: SettingsSectionId;
  /** Optional extra content rendered after the setting list. */
  children?: ReactNode;
}

/** Data-driven settings screen: registry controls + reset + global search entry. */
export function SettingsScreen({ title, subtitle, route, section, children }: SettingsScreenProps) {
  const params = useLocalSearchParams();
  const motionEnabled = useMotionEnabled();
  const focus = typeof params.focus === 'string' ? params.focus : undefined;
  const hydrated = useSettingsStore((s) => s.hydrated);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const focusedRowRef = useRef<ViewInstance>(null);
  const entries = useMemo(() => settingsForRoute(route), [route]);

  // Deep links from search include ?focus=<id>; scroll the highlighted row in.
  useEffect(() => {
    if (!hydrated || !focus || !focusedRowRef.current || !scrollRef.current) return;
    const timer = setTimeout(() => {
      const row = focusedRowRef.current;
      const scroll = scrollRef.current;
      if (!row || !scroll) return;
      row.measureLayout(
        scroll,
        (_x, y) => {
          scroll.scrollTo({ y: Math.max(0, y - 120), animated: motionEnabled });
        },
        () => undefined,
      );
    }, 80);
    return () => clearTimeout(timer);
  }, [focus, hydrated, entries, motionEnabled]);

  // The heading lives in SettingsHeader, so the bar only carries the actions.
  const header = (
    <TopBar showBack showSearch onSearchPress={openSettingsSearch} compactEdges />
  );

  if (!hydrated) {
    return (
      <Screen header={header} scrollRef={scrollRef} contentContainerStyle={{ paddingTop: Spacing.five + Spacing.base }}>
        <SettingsLoading />
      </Screen>
    );
  }

  const focusedEntry = focus ? entries.find((entry) => entry.id === focus) : undefined;

  return (
          <Screen header={header} scrollRef={scrollRef} contentContainerStyle={{ paddingTop: Spacing.five + Spacing.base }}>
      <SettingsHeader
        title={title}
        subtitle={subtitle}
        action={section ? <SettingsResetAction title={title} section={section} /> : undefined}
      />

      <SettingsSearchBar onPress={openSettingsSearch} />

      {focusedEntry ? (
        <SettingInfo tone="info" message={`Jumped to “${focusedEntry.title}”.`} />
      ) : null}

      {entries.length ? (
        <SettingsSection title="Options">
          <SettingControlsList entries={entries} focused={focus} focusedRef={focusedRowRef} />
        </SettingsSection>
      ) : null}

      {children}
    </Screen>
  );
}
