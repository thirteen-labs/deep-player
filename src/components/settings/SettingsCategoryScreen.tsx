import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import type { ScrollViewInstance, ViewInstance } from 'react-native';

import { TopBar } from '@/components/ui';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { useCapabilityStore } from '@/features/settings/capabilities/capability.registry';
import { useMotionEnabled } from '@/features/settings/hooks/use-motion';
import { settingsForRoute } from '@/features/settings/search/settings.search';
import { openSettingsSearch } from '@/features/settings/ui/navigation';
import type { SettingsSection } from '@/features/settings/types/settings.types';
import type { SettingsCategoryLink } from '@/features/settings/ui/categories';

import { SettingControlsList } from './SettingControlsList';
import { SettingInfo } from './SettingInfo';
import { SettingsCardList } from './SettingsCardList';
import { SettingsHeader } from './SettingsHeader';
import { SettingsResetAction } from './SettingsResetAction';
import { SettingsSection as SettingsSectionGroup } from './SettingsSection';

export interface SettingsCategoryScreenProps {
  title: string;
  description?: string;
  cards: SettingsCategoryLink[];
  /** Enables a category-level reset with confirmation. */
  section?: SettingsSection;
  /** Registry route; settings registered here are rendered inline. */
  route?: string;
  children?: ReactNode;
}

/** Category landing page built from links, optional custom content, and reset. */
export function SettingsCategoryScreen({
  title,
  description,
  cards,
  section,
  route,
  children,
}: SettingsCategoryScreenProps) {
  const params = useLocalSearchParams();
  const motionEnabled = useMotionEnabled();
  const focus = typeof params.focus === 'string' ? params.focus : undefined;
  const scrollRef = useRef<ScrollViewInstance>(null);
  const focusedRowRef = useRef<ViewInstance>(null);
  const entries = useMemo(() => (route ? settingsForRoute(route) : []), [route]);

  // Deep links from search include ?focus=<id>; scroll the highlighted row in.
  useEffect(() => {
    if (!focus || !focusedRowRef.current || !scrollRef.current) return;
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
  }, [entries, focus, motionEnabled]);

  const focusedEntry = focus ? entries.find((entry) => entry.id === focus) : undefined;
  const privateFoldersSupported = useCapabilityStore((s) => s.capabilities.system.privateFolders);
  const visibleCards = privateFoldersSupported
    ? cards
    : cards.filter(
        (item) =>
          item.route !== '/settings/private-vault' &&
          item.route !== '/settings/privacy/private-folders',
      );

  return (
          <Screen
      header={<TopBar showBack showSearch onSearchPress={openSettingsSearch} compactEdges />}
      scrollRef={scrollRef}
      contentContainerStyle={{ paddingTop: Spacing.five + Spacing.base }}>
      <SettingsHeader
        title={title}
        subtitle={description}
        action={
          section ? <SettingsResetAction title={title} section={section} /> : undefined
        }
      />
      {focusedEntry ? (
        <SettingInfo tone="info" message={`Jumped to "${focusedEntry.title}".`} />
      ) : null}
      {visibleCards.length ? <SettingsCardList title="Sections" items={visibleCards} /> : null}
      {entries.length ? (
        <SettingsSectionGroup title="General">
          <SettingControlsList entries={entries} focused={focus} focusedRef={focusedRowRef} />
        </SettingsSectionGroup>
      ) : null}
      {children}
    </Screen>
  );
}
