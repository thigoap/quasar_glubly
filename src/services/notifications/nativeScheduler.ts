import { LocalNotifications } from '@capacitor/local-notifications';
import type {
  NotificationPermissionState,
  NotificationScheduler,
  ReminderNotification,
} from './types';

function mapPermission(status: string): NotificationPermissionState {
  if (status === 'granted') return 'granted';
  if (status === 'denied') return 'denied';
  return 'prompt';
}

/**
 * Capacitor native scheduler: uses the OS local notification service so reminders
 * fire in the background, offline, according to the device's local timezone.
 * This module is only loaded dynamically on native platforms.
 */
export class NativeNotificationScheduler implements NotificationScheduler {
  readonly platform = 'native' as const;

  async getPermission(): Promise<NotificationPermissionState> {
    try {
      const status = await LocalNotifications.checkPermissions();
      return mapPermission(status.display);
    } catch {
      return 'unsupported';
    }
  }

  async requestPermission(): Promise<NotificationPermissionState> {
    try {
      const status = await LocalNotifications.requestPermissions();
      return mapPermission(status.display);
    } catch {
      return 'unsupported';
    }
  }

  async schedule(notifications: ReminderNotification[]): Promise<void> {
    await this.cancelAll();
    if (notifications.length === 0) return;

    const permission = await this.getPermission();
    if (permission !== 'granted') return;

    await LocalNotifications.schedule({
      notifications: notifications.map((notification) => ({
        id: notification.id,
        title: notification.title,
        body: notification.body,
        schedule: {
          at: notification.at,
          allowWhileIdle: true,
        },
        autoCancel: true,
      })),
    });
  }

  async cancelAll(): Promise<void> {
    try {
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length > 0) {
        await LocalNotifications.cancel({
          notifications: pending.notifications.map((notification) => ({
            id: notification.id,
          })),
        });
      }
    } catch {
      // Best effort cleanup only.
    }
  }
}
