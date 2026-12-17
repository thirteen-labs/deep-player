import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import Constants from 'expo-constants';

import { scanMedia } from '@/lib/library/scan';

export const BACKGROUND_SCAN_TASK = 'deep-player-background-scan';

// `TaskManager.defineTask` must run at module/global scope so the task is
// registered before the app initializes.
TaskManager.defineTask(BACKGROUND_SCAN_TASK, async () => {
  try {
    await scanMedia('all', { mode: 'delta' });
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function registerBackgroundScan(): Promise<void> {
  // Expo Go does not support background tasks; they only work in development
  // builds (dev client) or standalone apps. Skip with a warning in Expo Go.
  if (Constants.appOwnership === 'expo') {
    console.warn('[background] background scan not supported in Expo Go; skipping registration');
    return;
  }
  const status = await BackgroundTask.getStatusAsync();
  if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;
  await BackgroundTask.registerTaskAsync(BACKGROUND_SCAN_TASK, {});
}

export async function unregisterBackgroundScan(): Promise<void> {
  await BackgroundTask.unregisterTaskAsync(BACKGROUND_SCAN_TASK);
}
