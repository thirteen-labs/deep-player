import { formatTime } from '@/utils/format';

/**
 * Builds a video row subtitle: duration plus any extra labels (such as
 * resolution), prefixed with the resume point once playback passes 10 seconds.
 */
export function videoSubtitle(
  track: { durationMs: number },
  position: number,
  details: readonly (string | null | undefined)[] = [],
): string {
  const duration = track.durationMs > 0 ? formatTime(track.durationMs / 1000) : '0:00';
  const label = [duration, ...details].filter(Boolean).join(' · ');
  return position > 10 ? `Resume ${formatTime(position)} · ${label}` : label;
}
