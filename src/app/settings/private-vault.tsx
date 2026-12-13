import { FolderIcon } from '@solar-icons/react-native/linear/folder';
import { LockKeyholeIcon } from '@solar-icons/react-native/linear/lock-keyhole';
import { MagnifierIcon } from '@solar-icons/react-native/linear/magnifier';
import { SettingsIcon } from '@solar-icons/react-native/linear/settings';
import { ShieldKeyholeIcon } from '@solar-icons/react-native/linear/shield-keyhole';
import { router } from 'expo-router';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { TrackRow } from '@/components/track-row';
import {
  AppButton,
  EmptyState,
  InfoRow,
  LoadingState,
  Screen,
  SearchBar,
  IconButton,
  ThemedIcon,
  TopBar,
} from '@/components/ui';
import { SettingsHeader, SettingsSection } from '@/components/settings';
import { IconSize } from '@/constants/typography';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { withAlpha } from '@/utils/color';
import { useCapabilityStore } from '@/features/settings/capabilities/capability.registry';
import { applySearch } from '@/features/media-lists/services/media-query.service';
import type { Track } from '@/lib/db/schema';
import { useDbStore } from '@/lib/db/store';
import { isVaultUnlocked, subscribeVaultAccess } from '@/lib/vault/vault-access';
import {
  folderNameFromKey,
  listEligibleFolders,
  vaultTracksFrom,
} from '@/lib/vault/vault-paths';
import { usePlayerStore } from '@/stores/player-store';
import { openTrackSheet } from '@/stores/track-sheet-store';

function sortTracks(list: Track[]): Track[] {
  return [...list].sort(
    (a, b) =>
      (a.title || a.uri).localeCompare(b.title || b.uri) || a.uri.localeCompare(b.uri),
  );
}

/**
 * Private vault (spec 0002). Reads the full library only while the vault lock
 * flag is set by AppLockGate. All ordinary screens read the public snapshot,
 * so tracks listed here stay hidden everywhere else.
 */
export default function PrivateVaultScreen() {
  const privateFoldersSupported = useCapabilityStore((s) => s.capabilities.system.privateFolders);
  const unlocked = useSyncExternalStore(subscribeVaultAccess, isVaultUnlocked, () => false);

  const tracks = useDbStore((s) => s.tracks);
  const vaultFolders = useDbStore((s) => s.vaultFolders);
  const isLoaded = useDbStore((s) => s.isLoaded);
  const error = useDbStore((s) => s.error);
  const load = useDbStore((s) => s.load);
  const addVaultFolder = useDbStore((s) => s.addVaultFolder);
  const removeVaultFolder = useDbStore((s) => s.removeVaultFolder);
  const setQueue = usePlayerStore((s) => s.setQueue);
  const play = usePlayerStore((s) => s.play);
  const pruneVaultQueue = usePlayerStore((s) => s.pruneVaultQueue);
  const activeTrackId = usePlayerStore((s) => s.track?.id);

  const [query, setQuery] = useState('');
  const [selectedFolderKey, setSelectedFolderKey] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded) void load();
  }, [isLoaded, load]);

  const vaultKeys = useMemo(
    () => vaultFolders.map((folder) => folder.folderKey),
    [vaultFolders],
  );

  const eligibleFolders = useMemo(
    () => (unlocked ? listEligibleFolders(tracks, vaultKeys) : []),
    [unlocked, tracks, vaultKeys],
  );

  const allVaultTracks = useMemo(
    () => (unlocked ? sortTracks(vaultTracksFrom(tracks, vaultKeys)) : []),
    [unlocked, tracks, vaultKeys],
  );

  const folderTrackCounts = useMemo(() => {
    const counts = new Map<string, number>();
    if (!unlocked) return counts;
    for (const folder of vaultFolders) {
      counts.set(folder.folderKey, vaultTracksFrom(tracks, [folder.folderKey]).length);
    }
    return counts;
  }, [unlocked, vaultFolders, tracks]);

  const selectedTracks = useMemo(
    () =>
      unlocked && selectedFolderKey
        ? sortTracks(vaultTracksFrom(tracks, [selectedFolderKey]))
        : [],
    [unlocked, selectedFolderKey, tracks],
  );

  const searchResults = useMemo(
    () => applySearch(allVaultTracks, query).slice(0, 50),
    [allVaultTracks, query],
  );

  const hasQuery = query.trim().length > 0;

  function playFromList(list: Track[], track: Track) {
    const index = list.findIndex((item) => item.id === track.id);
    setQueue(list, index >= 0 ? index : 0);
    play(track);
  }

  async function handleAddFolder(folderKey: string) {
    setActionError(null);
    try {
      await addVaultFolder(folderKey);
      // Anything just vaulted must leave the pending queue right away. A
      // track that is already playing is allowed to finish.
      pruneVaultQueue();
    } catch (addError) {
      setActionError(String(addError));
    }
  }

  function confirmRemoveFolder(folderKey: string, name: string) {
    Alert.alert('Remove from vault?', `"${name}" will return to your library lists.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setActionError(null);
            try {
              await removeVaultFolder(folderKey);
              if (selectedFolderKey === folderKey) setSelectedFolderKey(null);
            } catch (removeError) {
              setActionError(String(removeError));
            }
          })();
        },
      },
    ]);
  }

  if (!privateFoldersSupported) {
    return (
      <Screen header={<TopBar showBack showSearch={false} sort={<IconButton icon={SettingsIcon} accessibilityLabel="Vault settings" size={44} iconSize={IconSize.action} onPress={() => router.push('/settings/privacy')} />} />}>
        <SettingsHeader title="Private Vault" subtitle="Hidden folders behind device lock." />
      <SecurityIntro
          title="Not available on this platform"
          description="The private vault needs iOS or Android device authentication. Hidden folders stay out of library lists — files are not encrypted."
        />
      </Screen>
    );
  }

  if (!unlocked) {
    return (
      <Screen header={<TopBar showBack showSearch={false} sort={<IconButton icon={SettingsIcon} accessibilityLabel="Vault settings" size={44} iconSize={IconSize.action} onPress={() => router.push('/settings/privacy')} />} />}>
        <SettingsHeader title="Private Vault" subtitle="Hidden folders behind device lock." />
      <SecurityIntro
          title="Vault is locked"
          description="Authenticate to open your private vault. Hidden folders stay out of library lists — files are not encrypted."
        />
      </Screen>
    );
  }

  const trackList = (list: Track[]) =>
    list.map((track) => (
      <TrackRow
        key={track.id}
        track={track}
        active={activeTrackId === track.id}
        onPress={() => playFromList(list, track)}
        onLongPress={() => openTrackSheet(track)}
      />
    ));

  return (
    <Screen header={<TopBar showBack showSearch={false} sort={<IconButton icon={SettingsIcon} accessibilityLabel="Vault settings" size={44} iconSize={IconSize.action} onPress={() => router.push('/settings/privacy')} />} />}>
      <SettingsHeader title="Private Vault" subtitle="Hidden folders behind device lock." />

    <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder="Search hidden tracks"
        accessibilityLabel="Search hidden tracks"
      />

      {actionError ? (
        <ThemedText type="bodySmall" themeColor="tint" accessibilityRole="alert">
          {actionError}
        </ThemedText>
      ) : null}

      {!isLoaded ? (
        <LoadingState message="Loading vault…" />
      ) : error ? (
        <SettingsSection title="Private Vault">
          <EmptyState
            icon={LockKeyholeIcon}
            message="Library unavailable"
            description={error}
            action={<AppButton label="Retry" onPress={() => void load()} />}
          />
        </SettingsSection>
      ) : hasQuery ? (
        <SettingsSection title="Hidden tracks">
          {searchResults.length > 0 ? (
            trackList(searchResults)
          ) : (
            <EmptyState
              icon={MagnifierIcon}
              message="No hidden tracks found"
              description="Try a different title, artist or album."
            />
          )}
        </SettingsSection>
      ) : selectedFolderKey ? (
        <>
          <AppButton
            label="All vault folders"
            variant="ghost"
            onPress={() => setSelectedFolderKey(null)}
          />
          <SettingsSection
            title={folderNameFromKey(selectedFolderKey)}
            description={`${selectedTracks.length} tracks`}>
            {selectedTracks.length > 0 ? (
              trackList(selectedTracks)
            ) : (
              <EmptyState icon={FolderIcon} message="No tracks in this folder" />
            )}
          </SettingsSection>
        </>
      ) : vaultFolders.length === 0 ? (
        <SettingsSection title="Private Vault">
          <EmptyState
            icon={LockKeyholeIcon}
            message="Your vault is empty"
            description="The vault hides folders from the app but not from someone with access to the device storage"
            action={
              <AppButton
                label="Add folders"
                accessibilityLabel="Add folders"
                icon={FolderIcon}
                onPress={() => setPickerOpen((open) => !open)}
              />
            }
          />
        </SettingsSection>
      ) : (
        <SettingsSection title="Vault folders">
          {vaultFolders.map((folder) => {
            const name = folderNameFromKey(folder.folderKey);
            const count = folderTrackCounts.get(folder.folderKey) ?? 0;
            return (
              <View key={folder.folderKey} style={styles.folderRow}>
                <View style={styles.folderInfo}>
                  <InfoRow
                    label={name}
                    subtitle={`${count} tracks · ${folder.folderKey}`}
                    icon={FolderIcon}
                    onPress={() => setSelectedFolderKey(folder.folderKey)}
                  />
                </View>
                <AppButton
                  label="Remove from vault"
                  accessibilityLabel={`Remove ${name} from vault`}
                  variant="ghost"
                  size="small"
                  onPress={() => confirmRemoveFolder(folder.folderKey, name)}
                />
              </View>
            );
          })}
          <AppButton
            label="Add folders"
            accessibilityLabel="Add folders"
            icon={FolderIcon}
            variant="ghost"
            onPress={() => setPickerOpen((open) => !open)}
          />
        </SettingsSection>
      )}

      {pickerOpen && !hasQuery && !selectedFolderKey ? (
        <SettingsSection title="Add folders">
          {eligibleFolders.length > 0 ? (
            eligibleFolders.map((folder) => (
              <InfoRow
                key={folder.folderKey}
                label={folder.name}
                subtitle={`${folder.count} tracks · ${folder.folderKey}`}
                icon={FolderIcon}
                onPress={() => void handleAddFolder(folder.folderKey)}
              />
            ))
          ) : (
            <ThemedText type="bodySmall" themeColor="textSecondary">
              No folders available to add. Scan your library first, or check that your media files
              expose folder paths.
            </ThemedText>
          )}
        </SettingsSection>
      ) : null}
    </Screen>
  );
}

/**
 * Vault entry panel (new-design.md §15): security illustration, plain-language
 * explanation and a link to the vault settings, before any authentication.
 */
function SecurityIntro({ title, description }: { title: string; description: string }) {
  const theme = useTheme();

  return (
    <SettingsSection>
      <View style={styles.hero}>
        <View style={[styles.heroIcon, { backgroundColor: withAlpha(theme.tint, 0.16) }]}>
          <ThemedIcon icon={ShieldKeyholeIcon} size={64} color="tint" strokeWidth={1.2} />
        </View>
        <View style={styles.pinRow}>
          {[0, 1, 2, 3].map((index) => (
            <View
              key={index}
              style={[
                styles.pinDot,
                index < 3
                  ? { backgroundColor: theme.text }
                  : { borderColor: theme.border, borderWidth: 1 },
              ]}
            />
          ))}
        </View>
        <ThemedText type="heading" style={styles.heroText}>
          {title}
        </ThemedText>
        <ThemedText type="bodySmall" themeColor="textSecondary" style={styles.heroText}>
          {description}
        </ThemedText>
        <AppButton
          label="Vault settings"
          icon={SettingsIcon}
          variant="ghost"
          onPress={() => router.push('/settings/privacy')}
        />
      </View>
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.base,
  },
  heroIcon: {
    width: 104,
    height: 104,
    borderRadius: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  heroText: {
    textAlign: 'center',
  },
  pinRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginVertical: Spacing.xs,
  },
  pinDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  folderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  folderInfo: {
    flex: 1,
    minWidth: 0,
  },
});
