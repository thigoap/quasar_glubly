import { Capacitor } from '@capacitor/core';
import type { NotificationScheduler } from './types';
import { WebNotificationScheduler } from './webScheduler';

let schedulerPromise: Promise<NotificationScheduler> | null = null;

async function createScheduler(): Promise<NotificationScheduler> {
  if (Capacitor.isNativePlatform()) {
    // Lazy-loaded so the native plugin is not part of the web bundle.
    const { NativeNotificationScheduler } = await import('./nativeScheduler');
    return new NativeNotificationScheduler();
  }
  return new WebNotificationScheduler();
}

/** Returns the singleton scheduler for the current platform. */
export function getNotificationScheduler(): Promise<NotificationScheduler> {
  schedulerPromise ??= createScheduler();
  return schedulerPromise;
}
