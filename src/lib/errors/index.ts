/**
 * Small error-reporting helpers.
 *
 * The app has no third-party crash SDK (fix-list D2 is still a product
 * decision), so failures that escape React or a fire-and-forget promise are
 * logged with a stable scope instead of vanishing silently.
 */

export function reportError(scope: string, error: unknown): void {
  console.warn(`[error] ${scope}`, error);
}

type ErrorUtilsLike = {
  getGlobalHandler?: () => ((error: Error, isFatal?: boolean) => void) | null;
  setGlobalHandler?: (handler: (error: Error, isFatal?: boolean) => void) => void;
};

let installed = false;

/**
 * Installs process-level handlers for unhandled rejections and fatal JS
 * errors. Safe to call more than once; the previous native handler is always
 * invoked so development redboxes keep working.
 */
export function installCrashHandlers(): void {
  if (installed) return;
  installed = true;

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('unhandledrejection', (event) => {
      console.error('[crash] unhandled rejection', event.reason);
    });
  }

  const errorUtils = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils;
  if (errorUtils?.setGlobalHandler) {
    const previous = errorUtils.getGlobalHandler?.();
    errorUtils.setGlobalHandler((error, isFatal) => {
      console.error('[crash] fatal JS error', error, { isFatal });
      previous?.(error, isFatal);
    });
  }
}

/** Runs a fire-and-forget promise and logs a scoped warning on failure. */
export function runTracked(scope: string, task: Promise<unknown> | (() => Promise<unknown>)): void {
  const promise = typeof task === 'function' ? task() : task;
  void Promise.resolve(promise).catch((error: unknown) => reportError(scope, error));
}
