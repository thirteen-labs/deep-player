/**
 * Commands a settings screen asks `SettingsRuntime` to perform.
 *
 * Screens must never touch native modules directly (see the settings
 * AGENTS.md). This tiny registry lets a screen request an imperative action
 * while the runtime stays the only caller of the native API.
 */

let clearVideoCacheHandler: (() => Promise<void>) | null = null;

export function registerClearVideoCache(handler: (() => Promise<void>) | null): void {
  clearVideoCacheHandler = handler;
}

export async function requestClearVideoCache(): Promise<void> {
  if (!clearVideoCacheHandler) {
    throw new Error('The video cache bridge is not ready yet. Try again in a moment.');
  }
  await clearVideoCacheHandler();
}
