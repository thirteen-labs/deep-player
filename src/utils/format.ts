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

/** Formats seconds as h:mm:ss. Player positions are already in seconds. */
export function formatTime(seconds: number): string {
  const total = Math.floor(Math.max(0, seconds || 0));
  return `${Math.floor(total / 3600)}:${pad2(Math.floor(total / 60) % 60)}:${pad2(total % 60)}`;
}

/**
 * Formats milliseconds as h:mm:ss, or d:hh:mm:ss at one day or more.
 * `formatTime` (seconds) is for player positions; `formatDurationMs` is the
 * single helper for stored durationMs values, badges and folder totals.
 */
export function formatDurationMs(ms: number | null | undefined): string {
  if (!ms || ms <= 0) return '';
  const total = Math.floor(ms / 1000);
  const days = Math.floor(total / 86400);
  const rest = total % 86400;
  const h = Math.floor(rest / 3600);
  const time = `${days > 0 ? pad2(h) : h}:${pad2(Math.floor(rest / 60) % 60)}:${pad2(rest % 60)}`;
  return days > 0 ? `${days}:${time}` : time;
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
