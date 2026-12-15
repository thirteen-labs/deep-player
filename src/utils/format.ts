/**
 * Duration units differ by source. The callers know their own source:
 * - `exeForMetadata()` (media store) returns milliseconds on Android and iOS
 *   (verified in the bundled native code, SDK 58).
 * - `@obsidian_north/nexa-metadata` returns seconds.
 * Values are never guessed by size.
 */
function clampDuration(value: number | null | undefined): number {
  const number = Number(value ?? 0);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

export function secondsToMs(seconds: number | null | undefined): number {
  return Math.round(clampDuration(seconds) * 1000);
}

export function msDuration(ms: number | null | undefined): number {
  return Math.round(clampDuration(ms));
}

const pad2 = (value: number): string => value.toString().padStart(2, '0');

/**
 * Shared clock rendering: `m:ss` under an hour, `h:mm:ss` at an hour or more,
 * `d:hh:mm:ss` at a day or more. Zero hours/days are never shown, so a
 * minutes-long song or video reads `3:45`, not `0:03:45`.
 */
function formatClock(totalSeconds: number): string {
  const total = Math.floor(Math.max(0, totalSeconds || 0));
  const days = Math.floor(total / 86400);
  const rest = total % 86400;
  const hours = Math.floor(rest / 3600);
  const minutes = Math.floor(rest / 60) % 60;
  const seconds = total % 60;
  if (days > 0) return `${days}:${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
  if (hours > 0) return `${hours}:${pad2(minutes)}:${pad2(seconds)}`;
  return `${minutes}:${pad2(seconds)}`;
}

/** Formats seconds as m:ss (or h:mm:ss over an hour). Player positions are already in seconds. */
export function formatTime(seconds: number): string {
  return formatClock(seconds || 0);
}

/**
 * Formats milliseconds as m:ss (h:mm:ss over an hour, d:hh:mm:ss over a day).
 * `formatTime` (seconds) is for player positions; `formatDurationMs` is the
 * single helper for stored durationMs values, badges and folder totals.
 */
export function formatDurationMs(ms: number | null | undefined): string {
  if (!ms || ms <= 0) return '';
  return formatClock(Math.floor(ms / 1000));
}

/** Formats a byte size as B / KB / MB / GB with one decimal place. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const rounded = value >= 100 || unit === 0 ? Math.round(value) : Math.round(value * 10) / 10;
  return `${rounded} ${units[unit]}`;
}

/** Formats big counts as 1.4M / 38k / 999 for compact stats. */
export function formatCount(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(value);
}
