import { EyeClosedIcon } from '@solar-icons/react-native/linear/eye-closed';
import { EyeIcon } from '@solar-icons/react-native/linear/eye';
import { useEffect } from 'react';

import { AppButton, InfoRow, Screen, TopBar, TrackList } from '@/components/ui';
import { SettingsHeader } from '@/components/settings';
import { openSettingsSearch } from '@/features/settings/ui/navigation';
import { useDbStore } from '@/lib/db/store';
import { usePlayerStore } from '@/stores/player-store';
import { openTrackSheet } from '@/stores/track-sheet-store';

/**
 * Manages blacklisted tracks. Hidden tracks stay in the database (and in
 * playlists) but are excluded from every library list until restored.
 */
export default function HiddenTracksScreen() {
  const hiddenTracks = useDbStore((s) => s.hiddenTracks);
  const isLoaded = useDbStore((s) => s.isLoaded);
  const load = useDbStore((s) => s.load);
  const setTrackHidden = useDbStore((s) => s.setTrackHidden);
  const play = usePlayerStore((s) => s.play);
  const setQueue = usePlayerStore((s) => s.setQueue);

  useEffect(() => {
    if (!isLoaded) void load();
  }, [isLoaded, load]);

  const restoreAll = () => {
    for (const track of hiddenTracks) {
      void setTrackHidden(track.id, false);
    }
  };

  return (
    <Screen
      fullWidth
      scrollable={false}
      header={<TopBar showBack showSearch onSearchPress={openSettingsSearch} />}>
      <SettingsHeader title="Hidden tracks" subtitle="Review and restore blacklisted tracks." />
      <InfoRow
        label="Hidden tracks"
        icon={EyeClosedIcon}
        iconSize={20}
        value={`${hiddenTracks.length}`}
        valueColor="textSecondary"
        subtitle="Hidden tracks stay on your device but are left out of library lists."
      />
      {hiddenTracks.length > 0 ? (
        <AppButton
          label="Restore all"
          icon={EyeIcon}
          variant="ghost"
          size="small"
          onPress={restoreAll}
        />
      ) : null}
      <TrackList
        tracks={hiddenTracks}
        isLoading={!isLoaded}
        onSelect={(track, index) => {
          setQueue(hiddenTracks, index);
          play(track);
        }}
        onMorePress={(track) => openTrackSheet(track)}
        emptyMessage="No hidden tracks."
        emptyDescription="Hide a track from its options sheet to blacklist it here."
      />
    </Screen>
  );
}
