/**
 * Compatibility facade for the media discovery engine. Existing callers import
 * from here; the implementation lives in `src/lib/media-engine/*`.
 */
export {
  scanLibrary,
  scanVideos,
  scanMedia,
  sweepDeletes,
  type ScanKind,
  type ScanOptions,
} from '@/lib/media-engine/scan-manager';
