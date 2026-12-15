import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import {
  SettingsEmptyState,
  SettingsHeader,
  SettingsSearchBar,
  SettingsSearchResult,
  SettingsSection,
} from '@/components/settings';
import { Screen, TopBar } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { formatSettingValue } from '@/features/settings/ui/control-config';
import {
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
} from '@/features/settings/search/recent-searches';
import { searchSettings } from '@/features/settings/search/settings.search';
import { getSettingById, useSettingsStore } from '@/features/settings/store/settings.store';
import { useTheme } from '@/hooks/use-theme';

/** Global offline settings search (spec §8). */
export default function SettingsSearchScreen() {
  const theme = useTheme();
  const settings = useSettingsStore((s) => s.settings);
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState<string[]>(() => getRecentSearches());

  const results = useMemo(() => searchSettings(query), [query]);

  // Search opens the setting's own page and highlights the row there. The
  // landing page no longer renders controls inline, so a focus param on it
  // would have nothing to highlight.
  const openResult = (id: string, title: string, route: string) => {
    addRecentSearch(title);
    setRecent(getRecentSearches());
    router.push(`${route}?focus=${encodeURIComponent(id)}` as never);
  };

  return (
    <Screen
      header={
        <TopBar showBack showSearch={false} />
      }>
      <SettingsHeader title="Search" subtitle="Find any setting across Deep Player — works offline." />

      <SettingsSearchBar value={query} onChangeText={setQuery} placeholder="Search settings…" />

      {!query.trim() && recent.length ? (
        <SettingsSection title="Recent searches">
          <View style={styles.chips}>
            {recent.map((item) => (
              <Pressable
                key={item}
                accessibilityRole="button"
                onPress={() => setQuery(item)}
                style={[styles.chip, { borderColor: theme.border, backgroundColor: theme.backgroundElement }]}>
                <ThemedText type="bodySmall" themeColor="text">
                  {item}
                </ThemedText>
              </Pressable>
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear recent searches"
            onPress={() => {
              clearRecentSearches();
              setRecent([]);
            }}
            style={styles.clear}>
            <ThemedText type="label" themeColor="accent">
              Clear recent
            </ThemedText>
          </Pressable>
        </SettingsSection>
      ) : null}

      {query.trim() ? (
        results.length ? (
          <SettingsSection title={`${results.length} result${results.length === 1 ? '' : 's'}`}>
            {results.map((entry) => (
              <SettingsSearchResult
                key={entry.id}
                entry={entry}
                valueLabel={formatSettingValue(entry.id, getSettingById(settings, entry.id))}
                onPress={() => openResult(entry.id, entry.title, entry.route)}
              />
            ))}
          </SettingsSection>
        ) : (
          <SettingsEmptyState title="No matches" message={`Nothing found for “${query}”.`} />
        )
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, paddingHorizontal: Spacing.base },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: Spacing.md,
  },
  clear: { minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.base, marginTop: Spacing.sm },
});
