export type NotificationPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';

export interface ReminderNotification {
  /** Stable int32 id derived from the scheduled timestamp. */
  id: number;
  /** Local Date when the notification should be shown. */
  at: Date;
  title: string;
  body: string;
}

/** Platform abstraction for local notifications (web/PWA vs. Capacitor native). */
export interface NotificationScheduler {
  readonly platform: 'web' | 'native';
  getPermission(): Promise<NotificationPermissionState>;
  requestPermission(): Promise<NotificationPermissionState>;
  /** Replaces all pending Glubly notifications with the given list. */
  schedule(notifications: ReminderNotification[]): Promise<void>;
  cancelAll(): Promise<void>;
}
