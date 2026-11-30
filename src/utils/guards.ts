/** Builds an O(1) string-enum type guard from the set of allowed values. */
export function createStringSetGuard<T extends string>(
  values: Iterable<string>,
): (value: unknown) => value is T {
  const allowed = new Set<string>(values);
  return (value): value is T => typeof value === 'string' && allowed.has(value);
}
