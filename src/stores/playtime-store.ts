import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

import { getKeyValueStorage } from '@/lib/storage/mmkv';

type PlaytimeKind = 'music' | 'video';

type PlaytimeState = {
  musicMs: number;
  videoMs: number;
  recordSample: (kind: PlaytimeKind, currentTime: number, playing: boolean) => void;
};

const MAX_SAMPLE_GAP_SECONDS = 2;

export const usePlaytimeStore = create<PlaytimeState>()(
  persist(
    (set) => {
      // Transient "last seen position" per kind. Not persisted: a fresh
      // session simply starts a new sample on the first tick.
      const samples: Record<PlaytimeKind, number | null> = { music: null, video: null };

      const addMs = (kind: PlaytimeKind, ms: number) =>
        set((state) => (kind === 'music' ? { musicMs: state.musicMs + ms } : { videoMs: state.videoMs + ms }));

      return {
        musicMs: 0,
        videoMs: 0,
        recordSample: (kind, currentTime, playing) => {
          const prev = samples[kind];
          if (!playing) {
            samples[kind] = null;
            return;
          }
          if (prev !== null) {
            const deltaSeconds = currentTime - prev;
            if (deltaSeconds > 0 && deltaSeconds <= MAX_SAMPLE_GAP_SECONDS) {
              addMs(kind, deltaSeconds * 1000);
            }
          }
          samples[kind] = currentTime;
        },
      };
    },
    {
      name: 'deep-player-playtime-v1',
      storage: createJSONStorage(() => getKeyValueStorage('deep-player-playtime')),
      partialize: (state) => ({ musicMs: state.musicMs, videoMs: state.videoMs }),
    },
  ),
);