/** Shared types for the DeepScan media engine. */

export type ScanMode = 'full' | 'delta';

export type ScanKind = 'all' | 'music' | 'video';

export type ScanCheckpoint = {
  runId: string;
  kind: ScanKind;
  mode: ScanMode;
  lastOffset: number;
  lastId: string | null;
  /** Asset ids seen so far; persisted so a resumed full scan can still prune. */
  seenIds?: string[];
  /** Asset ids whose URI could not be resolved; persisted to avoid pruning them on resume. */
  skippedIds?: string[];
  /** Value of the lastSuccessfulSyncAt marker when the checkpoint was written. */
  markerValue?: string | null;
  /** Progress counts for resume reporting. */
  counts?: { pages: number; seen: number; resolved: number };
  /** Unix ms when this checkpoint was written. */
  savedAt?: number;
};