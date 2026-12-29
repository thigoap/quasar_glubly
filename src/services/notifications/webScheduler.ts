import type {
  NotificationPermissionState,
  NotificationScheduler,
  ReminderNotification,
} from './types';

const NOTIFICATION_TAG_PREFIX = 'glubly-reminder-';
const MAX_TIMEOUT_MS = 2_147_483_647;

interface TimestampTriggerWindow extends Window {
  TimestampTrigger?: new (timestamp: number) => unknown;
}

interface TriggerNotificationOptions extends NotificationOptions {
  showTrigger?: unknown;
}

function mapPermission(permission: NotificationPermission): NotificationPermissionState {
  if (permission === 'granted') return 'granted';
  if (permission === 'denied') return 'denied';
  return 'prompt';
}

/**
 * Web/PWA local notification scheduler.
 *
 * - Uses the Notification Triggers API (`showTrigger`) when the browser supports
 *   it (Chromium-based mobile browsers). Triggered notifications are handed to the
 *   service worker and can fire while the app is not running and offline.
 * - Otherwise falls back to in-page timers that show notifications through the
 *   service worker (or the Notification constructor) while the app is open.
 */
export class WebNotificationScheduler implements NotificationScheduler {
  readonly platform = 'web' as const;
  private readonly timers = new Set<number>();

  private isSupported(): boolean {
    return typeof window !== 'undefined' && typeof Notification !== 'undefined';
  }

  private supportsTriggers(): boolean {
    if (!this.isSupported() || !('serviceWorker' in navigator)) return false;
    const triggerWindow = window as TimestampTriggerWindow;
    return typeof triggerWindow.TimestampTrigger === 'function';
  }

  getPermission(): Promise<NotificationPermissionState> {
    if (!this.isSupported()) return Promise.resolve('unsupported');
    return Promise.resolve(mapPermission(Notification.permission));
  }

  async requestPermission(): Promise<NotificationPermissionState> {
    if (!this.isSupported()) return 'unsupported';
    if (Notification.permission !== 'default') return mapPermission(Notification.permission);
    try {
      return mapPermission(await Notification.requestPermission());
    } catch {
      return mapPermission(Notification.permission);
    }
  }

  async cancelAll(): Promise<void> {
    for (const timerId of this.timers) window.clearTimeout(timerId);
    this.timers.clear();

    if (!('serviceWorker' in navigator)) return;
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) return;
      const shown = await registration.getNotifications();
      for (const notification of shown) {
        if (notification.tag?.startsWith(NOTIFICATION_TAG_PREFIX)) notification.close();
      }
    } catch {
      // Best effort cleanup only.
    }
  }

  async schedule(notifications: ReminderNotification[]): Promise<void> {
    await this.cancelAll();
    if (notifications.length === 0) return;

    const permission = await this.getPermission();
    if (permission !== 'granted') return;

    if (this.supportsTriggers()) {
      const scheduledWithTriggers = await this.scheduleWithTriggers(notifications);
      if (scheduledWithTriggers) return;
    }

    for (const notification of notifications) this.scheduleTimer(notification);
  }

  private async scheduleWithTriggers(notifications: ReminderNotification[]): Promise<boolean> {
    const triggerWindow = window as TimestampTriggerWindow;
    const Trigger = triggerWindow.TimestampTrigger;
    if (!Trigger) return false;

    try {
      const registration = await navigator.serviceWorker.ready;
      for (const notification of notifications) {
        const options: TriggerNotificationOptions = {
          body: notification.body,
          tag: `${NOTIFICATION_TAG_PREFIX}${notification.id}`,
          data: { url: './' },
          showTrigger: new Trigger(notification.at.getTime()),
        };
        await registration.showNotification(notification.title, options);
      }
      return true;
    } catch {
      // Triggers can be unavailable even when the constructor exists (e.g. insecure context).
      await this.cancelAll();
      return false;
    }
  }

  private scheduleTimer(notification: ReminderNotification): void {
    const delay = notification.at.getTime() - Date.now();
    if (delay <= 0 || delay > MAX_TIMEOUT_MS) return;
    const timerId = window.setTimeout(() => {
      this.timers.delete(timerId);
      void this.showNow(notification);
    }, delay);
    this.timers.add(timerId);
  }

  private async showNow(notification: ReminderNotification): Promise<void> {
    const options: NotificationOptions = {
      body: notification.body,
      tag: `${NOTIFICATION_TAG_PREFIX}${notification.id}`,
      data: { url: './' },
    };

    if ('serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.ready;
        await registration.showNotification(notification.title, options);
        return;
      } catch {
        // Fall back to the Notification constructor below.
      }
    }

    try {
      const shown = new Notification(notification.title, options);
      shown.onclick = () => {
        window.focus();
        shown.close();
      };
    } catch {
      // Ignore display failures; the in-app UI remains fully functional.
    }
  }
}
