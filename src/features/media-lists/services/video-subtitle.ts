import { formatDurationMs, formatTime } from '@/utils/format';

/**
 * Builds a video row subtitle: duration plus any extra labels (such as
 * resolution), prefixed with the resume point once playback passes 10s.
 * Grid tiles pass includeDuration=false because their thumbnail badge
 * already shows the duration.
 */
export function videoSubtitle(
  track: { durationMs: number },
  position: number,
  details: readonly (string | null | undefined)[] = [],
  includeDuration = true,
): string {
  const label = [includeDuration ? formatDurationMs(track.durationMs) : '', ...details]
    .filter(Boolean)
    .join(' · ');
  const resume = position > 10 ? `Resume ${formatTime(position)}` : '';
  return [resume, label].filter(Boolean).join(' · ');
}
