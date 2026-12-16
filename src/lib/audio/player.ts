import {
  useAudioPlaylist,
  useAudioPlaylistStatus,
  type AudioPlaylist,
  type AudioPlaylistStatus,
} from 'expo-audio';

export type AudioHandle = {
  player: AudioPlaylist;
  status: AudioPlaylistStatus;
};

/**
 * Wraps the shared `expo-audio` playlist player: the playlist handle keeps the
 * whole queue so the OS lock screen can show next/previous controls and
 * auto-advance runs in native code. Status updates come every 250ms.
 */
export function useAppAudio(): AudioHandle {
  const playlist = useAudioPlaylist({ sources: [], updateInterval: 250, loop: 'none' });
  const status = useAudioPlaylistStatus(playlist);
  return { player: playlist, status };
}
