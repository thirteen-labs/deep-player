import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { env } from '@/config/env';

let initialization: Promise<void> | null = null;

export function isNotificationSupported(): boolean {
  return env.enableNotifications && Platform.OS !== 'web';
}

export function initializeNotifications(): Promise<void> {
  if (!isNotificationSupported()) return Promise.resolve();
  if (!initialization) {
    initialization = (async () => {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldPlaySound: false,
          shouldSetBadge: false,
          shouldShowBanner: true,
          shouldShowList: true,
        }),
      });

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'Default',
          // eslint-disable-next-line import/namespace -- AndroidImportance is re-exported through `export *` from expo-notifications' root.
          importance: Notifications.AndroidImportance.DEFAULT,
        });
        await Notifications.setNotificationChannelAsync(SCAN_CHANNEL_ID, {
          name: 'Library scan',
          // eslint-disable-next-line import/namespace -- AndroidImportance is re-exported through `export *` from expo-notifications' root.
          importance: Notifications.AndroidImportance.LOW,
          sound: null,
          vibrationPattern: null,
        });
      }
    })().catch((error) => {
      initialization = null;
      throw error;
    });
  }
  return initialization;
}

export const SCAN_CHANNEL_ID = 'library-scan';
export const SCAN_NOTIFICATION_ID = 'library-scan-progress';

/** Scan phase labels, shared by the in-app card and the system notification. */
export const SCAN_PHASE_LABELS: Record<string, string> = {
  searching: 'Searching for files…',
  reading: 'Reading file details…',
  tagging: 'Reading tags and artwork…',
  thumbnails: 'Creating video thumbnails…',
  saving: 'Saving to your library…',
  done: 'Finishing up…',
};

/**
 * Shows or updates the sticky scan notification. Re-scheduling with the same
 * identifier updates the visible notification in place on Android.
 * expo-notifications has no progress-bar field, so the percent goes in the
 * text. Safe to call on any platform; failures are swallowed so a scan never
 * fails because of its notification.
 */
export async function showScanNotification(input: {
  title: string;
  body: string;
}): Promise<void> {
  if (!isNotificationSupported()) return;
  try {
    await initializeNotifications();
    await Notifications.scheduleNotificationAsync({
      identifier: SCAN_NOTIFICATION_ID,
      content: {
        title: input.title,
        body: input.body,
        sound: false,
        sticky: true,
        autoDismiss: false,
        priority: 'low',
        data: { kind: 'library-scan' },
      },
      trigger: Platform.OS === 'android' ? { channelId: SCAN_CHANNEL_ID } : null,
    });
  } catch {
    // A scan must not fail because its notification failed.
  }
}

/** Removes the scan notification. Safe to call when no notification is shown. */
export async function hideScanNotification(): Promise<void> {
  if (!isNotificationSupported()) return;
  try {
    await Notifications.dismissNotificationAsync(SCAN_NOTIFICATION_ID);
  } catch {
    // Nothing to dismiss.
  }
  try {
    await Notifications.cancelScheduledNotificationAsync(SCAN_NOTIFICATION_ID);
  } catch {
    // Nothing scheduled.
  }
}
