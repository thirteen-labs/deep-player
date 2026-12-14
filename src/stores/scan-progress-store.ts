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
  /** Set when the user dismisses the modal; the scan stops after the current page. */
  cancelRequested: boolean;
  start: (kind: ScanKind) => void;
  update: (patch: Partial<Pick<ScanProgressState, 'phase' | 'found' | 'processed'>>) => void;
  requestCancel: () => void;
  finish: () => void;
  cancel: () => void;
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
  cancelRequested: false,
  start: (kind) =>
    set({
      active: true,
      kind,
      phase: 'searching',
      found: 0,
      processed: 0,
      error: null,
      cancelRequested: false,
    }),
  update: (patch) => set(patch),
  requestCancel: () => set({ cancelRequested: true }),
  finish: () => set({ active: false, phase: 'done', error: null, cancelRequested: false }),
  cancel: () => set({ active: false, phase: 'done', error: null, cancelRequested: false }),
  fail: (message) => set({ active: false, error: message, cancelRequested: false }),
}));
