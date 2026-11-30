/** Clamps a value to an inclusive range. Non-finite values propagate. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Clamps a value to an inclusive range, substituting `fallback` for NaN and
 * Infinity. Use for user-editable numbers that must never carry bad values.
 */
export function clampFinite(value: number, min: number, max: number, fallback: number): number {
  return clamp(Number.isFinite(value) ? value : fallback, min, max);
}
