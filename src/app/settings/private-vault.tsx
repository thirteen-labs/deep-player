import { Folder, Safe, Search, Xmark } from 'iconoir-react-native';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Alert, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { TrackRow } from '@/components/track-row';
import {
  AppButton,
  EmptyState,
  IconButton,
  InfoRow,
  LoadingState,
  Screen,
  SectionCard,
  ThemedIcon,
  TopBar,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getTypographyStyles } from '@/constants/typography';
import { useCapabilityStore } from '@/features/settings/capabilities/capability.registry';
import { applySearch } from '@/features/media-lists/services/media-query.service';
import { useTheme } from '@/hooks/use-theme';
import type { Track } from '@/lib/db/schema';
import { useDbStore } from '@/lib/db/store';
import { isVaultUnlocked, subscribeVaultAccess } from '@/lib/vault/vault-access';
import {
  folderNameFromKey,
  listEligibleFolders,
  vaultTracksFrom,
} from '@/lib/vault/vault-paths';
import { useFontScale } from '@/stores/font-size-store';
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
  const theme = useTheme();
  const fontScale = useFontScale();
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
        <SectionCard title="Private Vault" icon={Safe} iconSize={18}>
          <EmptyState
            icon={Safe}
            message="Private vault is available on iOS and Android only"
          />
        </SectionCard>
      </Screen>
    );
  }

  if (!unlocked) {
    return (
      <Screen header={<TopBar title="Private Vault" showBack showSearch={false} />}>
        <SectionCard title="Private Vault" icon={Safe} iconSize={18}>
          <EmptyState
            icon={Safe}
            message="Vault is locked"
            description="Authenticate to open your private vault"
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
      <View
        style={[
          styles.field,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        ]}>
        <ThemedIcon icon={Search} size={18} color="textSecondary" />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search hidden tracks"
          placeholderTextColor={theme.textSecondary}
          style={[getTypographyStyles(fontScale).body, styles.input, { color: theme.text }]}
          accessibilityLabel="Search hidden tracks"
          returnKeyType="search"
        />
        {hasQuery ? (
          <IconButton icon={Xmark} accessibilityLabel="Clear search" onPress={() => setQuery('')} />
        ) : null}
      </View>

      {actionError ? (
        <ThemedText type="bodySmall" themeColor="tint" accessibilityRole="alert">
          {actionError}
        </ThemedText>
      ) : null}

      {!isLoaded ? (
        <LoadingState message="Loading vault…" />
      ) : error ? (
        <SectionCard title="Private Vault" icon={Safe} iconSize={18}>
          <EmptyState
            icon={Safe}
            message="Library unavailable"
            description={error}
            action={<AppButton label="Retry" onPress={() => void load()} />}
          />
        </SectionCard>
      ) : hasQuery ? (
        <SectionCard title="Hidden tracks" icon={Search} iconSize={18} gap={Spacing.one}>
          {searchResults.length > 0 ? (
            trackList(searchResults)
          ) : (
            <EmptyState
              icon={Search}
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
            icon={Folder}
            iconSize={18}
            gap={Spacing.one}>
            {selectedTracks.length > 0 ? (
              trackList(selectedTracks)
            ) : (
              <EmptyState icon={Folder} message="No tracks in this folder" />
            )}
          </SectionCard>
        </>
      ) : vaultFolders.length === 0 ? (
        <SectionCard title="Private Vault" icon={Safe} iconSize={18}>
          <EmptyState
            icon={Safe}
            message="Your vault is empty"
            description="The vault hides folders from the app but not from someone with access to the device storage"
            action={
              <AppButton
                label="Add folders"
                accessibilityLabel="Add folders"
                icon={Folder}
                onPress={() => setPickerOpen((open) => !open)}
              />
            }
          />
        </SectionCard>
      ) : (
        <SectionCard title="Vault folders" icon={Folder} iconSize={18} gap={Spacing.one}>
          {vaultFolders.map((folder) => {
            const name = folderNameFromKey(folder.folderKey);
            const count = folderTrackCounts.get(folder.folderKey) ?? 0;
            return (
              <View key={folder.folderKey} style={styles.folderRow}>
                <View style={styles.folderInfo}>
                  <InfoRow
                    label={name}
                    subtitle={`${count} tracks · ${folder.folderKey}`}
                    icon={Folder}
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
            icon={Folder}
            variant="ghost"
            onPress={() => setPickerOpen((open) => !open)}
          />
        </SectionCard>
      )}

      {pickerOpen && !hasQuery && !selectedFolderKey ? (
        <SectionCard title="Add folders" icon={Folder} iconSize={18} gap={Spacing.one}>
          {eligibleFolders.length > 0 ? (
            eligibleFolders.map((folder) => (
              <InfoRow
                key={folder.folderKey}
                label={folder.name}
                subtitle={`${folder.count} tracks · ${folder.folderKey}`}
                icon={Folder}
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
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderWidth: 1,
    borderRadius: 28,
    borderCurve: 'continuous',
  },
  input: {
    flex: 1,
    minWidth: 0,
  },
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
