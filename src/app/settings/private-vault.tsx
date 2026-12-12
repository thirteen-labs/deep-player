import { FolderIcon } from '@solar-icons/react-native/linear/folder';
import { LockKeyholeIcon } from '@solar-icons/react-native/linear/lock-keyhole';
import { MagnifierIcon } from '@solar-icons/react-native/linear/magnifier';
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
  SectionCard,
  TopBar,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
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
      <Screen header={<TopBar title="Private Vault" showBack showSearch={false} />}>
        <SectionCard title="Private Vault" icon={LockKeyholeIcon} iconSize={18}>
          <EmptyState
            icon={LockKeyholeIcon}
            message="Private vault is available on iOS and Android only"
          />
        </SectionCard>
      </Screen>
    );
  }

  if (!unlocked) {
    return (
      <Screen header={<TopBar title="Private Vault" showBack showSearch={false} />}>
        <SectionCard title="Private Vault" icon={LockKeyholeIcon} iconSize={18}>
          <EmptyState
            icon={LockKeyholeIcon}
            message="Vault is locked"
            description="Authenticate to open your private vault. Hidden folders stay out of library lists — files are not encrypted."
          />
        </SectionCard>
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
    <Screen header={<TopBar title="Private Vault" showBack showSearch={false} />}>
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
        <SectionCard title="Private Vault" icon={LockKeyholeIcon} iconSize={18}>
          <EmptyState
            icon={LockKeyholeIcon}
            message="Library unavailable"
            description={error}
            action={<AppButton label="Retry" onPress={() => void load()} />}
          />
        </SectionCard>
      ) : hasQuery ? (
        <SectionCard title="Hidden tracks" icon={MagnifierIcon} iconSize={18} gap={Spacing.one}>
          {searchResults.length > 0 ? (
            trackList(searchResults)
          ) : (
            <EmptyState
              icon={MagnifierIcon}
              message="No hidden tracks found"
              description="Try a different title, artist or album."
            />
          )}
        </SectionCard>
      ) : selectedFolderKey ? (
        <>
          <AppButton
            label="All vault folders"
            variant="ghost"
            onPress={() => setSelectedFolderKey(null)}
          />
          <SectionCard
            title={folderNameFromKey(selectedFolderKey)}
            subtitle={`${selectedTracks.length} tracks`}
            icon={FolderIcon}
            iconSize={18}
            gap={Spacing.one}>
            {selectedTracks.length > 0 ? (
              trackList(selectedTracks)
            ) : (
              <EmptyState icon={FolderIcon} message="No tracks in this folder" />
            )}
          </SectionCard>
        </>
      ) : vaultFolders.length === 0 ? (
        <SectionCard title="Private Vault" icon={LockKeyholeIcon} iconSize={18}>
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
        </SectionCard>
      ) : (
        <SectionCard title="Vault folders" icon={FolderIcon} iconSize={18} gap={Spacing.one}>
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
        </SectionCard>
      )}

      {pickerOpen && !hasQuery && !selectedFolderKey ? (
        <SectionCard title="Add folders" icon={FolderIcon} iconSize={18} gap={Spacing.one}>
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
        </SectionCard>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  folderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  folderInfo: {
    flex: 1,
    minWidth: 0,
  },
});
