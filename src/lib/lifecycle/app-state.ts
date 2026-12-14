/**
 * Single AppState subscriber with an explicit handler order.
 *
 * Previously four modules each listened for `change`, so the order in which
 * privacy clearing, lock, resume and scanning ran was implicit (fix-list M5).
 * Handlers register with a phase; lower phases run first on every transition.
 */
import { AppState, type AppStateStatus } from 'react-native';

import { reportError } from '@/lib/errors';

export const AppStatePhase = {
  privacy: 0,
  player: 10,
  appLock: 20,
  scan: 30,
} as const;

export type AppStateHandler = (state: AppStateStatus) => void;

type Entry = { phase: number; id: string; handler: AppStateHandler };
const entries = new Map<string, Entry>();

/** Registers a handler under a stable id. Returns an unregister function. */
export function registerAppStateHandler(phase: number, id: string, handler: AppStateHandler): () => void {
  entries.set(id, { phase, id, handler });
  return () => {
    entries.delete(id);
  };
}

/** Installs the one native listener. Call once, from the root layout. */
export function installAppStateCoordinator(): () => void {
  const subscription = AppState.addEventListener('change', (state) => {
    const ordered = [...entries.values()].sort(
      (a, b) => a.phase - b.phase || a.id.localeCompare(b.id),
    );
    for (const entry of ordered) {
      try {
        entry.handler(state);
      } catch (error) {
        // One handler failing must not prevent the rest of the lifecycle work.
        reportError(`appState:${entry.id}`, error);
      }
    }
  });
  return () => subscription.remove();
}
