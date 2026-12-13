import { create } from 'zustand';

import type { ScanKind } from '@/lib/library/scan';

/** Stages reported while the media library is being fetched and indexed. */
export type ScanPhase = 'searching' | 'reading' | 'tagging' | 'thumbnails' | 'saving' | 'done';

type ScanProgressState = {
  active: boolean;
  kind: ScanKind | null;
  phase: ScanPhase;
  found: number;
  processed: number;
  error: string | null;
  start: (kind: ScanKind) => void;
  update: (patch: Partial<Pick<ScanProgressState, 'phase' | 'found' | 'processed'>>) => void;
  finish: () => void;
  fail: (message: string) => void;
};

/**
 * Global state behind the file-fetch progress modal. Scans run from startup,
 * background resumes and manual rescans, so progress cannot live in one screen.
 */
export const useScanProgressStore = create<ScanProgressState>((set) => ({
  active: false,
  kind: null,
  phase: 'searching',
  found: 0,
  processed: 0,
  error: null,
  start: (kind) => set({ active: true, kind, phase: 'searching', found: 0, processed: 0, error: null }),
  update: (patch) => set(patch),
  finish: () => set({ active: false, phase: 'done', error: null }),
  fail: (message) => set({ active: false, error: message }),
}));
