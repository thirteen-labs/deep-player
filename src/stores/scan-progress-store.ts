import { create } from 'zustand';

import type { ScanKind } from '@/lib/library/scan';
import {
  hideScanNotification,
  SCAN_PHASE_LABELS,
  showScanNotification,
} from '@/lib/notifications';

/** Stages reported while the media library is being fetched and indexed. */
export type ScanPhase = 'searching' | 'reading' | 'tagging' | 'thumbnails' | 'saving' | 'done';

type ScanProgressState = {
  active: boolean;
  kind: ScanKind | null;
  phase: ScanPhase;
  found: number;
  processed: number;
  error: string | null;
  /** Hidden by the user for this scan; the scan keeps running. */
  dismissed: boolean;
  /** Set when the user cancels the modal; the scan stops after the current page. */
  cancelRequested: boolean;
  start: (kind: ScanKind) => void;
  update: (patch: Partial<Pick<ScanProgressState, 'phase' | 'found' | 'processed'>>) => void;
  dismiss: () => void;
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
  dismissed: false,
  cancelRequested: false,
  start: (kind) =>
    set({
      active: true,
      kind,
      phase: 'searching',
      found: 0,
      processed: 0,
      error: null,
      dismissed: false,
      cancelRequested: false,
    }),
  update: (patch) => set(patch),
  dismiss: () => set({ dismissed: true }),
  requestCancel: () => set({ cancelRequested: true }),
  finish: () => set({ active: false, phase: 'done', error: null, dismissed: false, cancelRequested: false }),
  cancel: () => set({ active: false, phase: 'done', error: null, dismissed: false, cancelRequested: false }),
  fail: (message) => set({ active: false, error: message, dismissed: false, cancelRequested: false }),
}));

/** Scan kind labels, shared by the in-app card and the system notification. */
const KIND_LABELS: Record<ScanKind, string> = {
  all: 'Music & videos',
  music: 'Music',
  video: 'Videos',
};

/**
 * Mirrors scan progress into a sticky system notification, so it stays
 * visible when the app is in the background. The in-app card above the tab
 * bar is unchanged. Updates are throttled: at most one notification write per
 * second, and only when the percent or the counts change.
 */
let lastShown = '';
let lastShownAt = 0;

useScanProgressStore.subscribe((state) => {
  if (!state.active) {
    if (lastShown) {
      lastShown = '';
      lastShownAt = 0;
      void hideScanNotification();
    }
    return;
  }
  const kindLabel = state.kind ? KIND_LABELS[state.kind] : 'Your library';
  const phaseLabel = SCAN_PHASE_LABELS[state.phase] ?? 'Fetching your files…';
  const countLabel =
    state.found > 0
      ? `${Math.min(state.processed, state.found)} of ${state.found} files`
      : 'Looking through your library…';
  const body = `${phaseLabel} · ${countLabel}`;
  const key = `${kindLabel}|${body}|${state.dismissed}`;
  const now = Date.now();
  if (key === lastShown && now - lastShownAt < 1000) return;
  lastShown = key;
  lastShownAt = now;
  void showScanNotification({ title: `Fetching ${kindLabel}…`, body });
});
