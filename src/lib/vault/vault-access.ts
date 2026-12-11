/**
 * In memory vault lock flag. AppLockGate is the only writer.
 * Vault reads and mutations fail closed when this is false.
 */
let unlocked = false;
const listeners = new Set<() => void>();

export function isVaultUnlocked(): boolean {
  return unlocked;
}

export function subscribeVaultAccess(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setVaultUnlocked(next: boolean): void {
  if (unlocked === next) return;
  unlocked = next;
  for (const listener of listeners) listener();
}

export function requireVaultUnlocked(): void {
  if (!unlocked) throw new Error('Vault is locked');
}
