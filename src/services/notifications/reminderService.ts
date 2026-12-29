import { buildReminderSchedule, reminderNotificationId } from '@/domain/reminders';
import { t } from '@/i18n';
import type { ReminderSettings } from '@/types/models';
import { getNotificationScheduler } from './index';
import type { ReminderNotification } from './types';

export const REMINDER_HORIZON_DAYS = 7;

export interface ApplyReminderOptions {
  /** When true, the rest of today is skipped (goal already reached). */
  goalReachedToday?: boolean;
  now?: Date;
}

/**
 * Recomputes and replaces the device's pending local notifications.
 *
 * - Disabled settings cancel every pending reminder.
 * - No scheduling happens without notification permission.
 * - When today's goal is reached, today's remaining reminders are skipped and
 *   scheduling resumes tomorrow.
 */
export async function applyReminderSchedule(
  settings: ReminderSettings,
  options: ApplyReminderOptions = {},
): Promise<boolean> {
  try {
    const scheduler = await getNotificationScheduler();

    if (!settings.enabled) {
      await scheduler.cancelAll();
      return true;
    }

    const permission = await scheduler.getPermission();
    if (permission !== 'granted') {
      await scheduler.cancelAll();
      return false;
    }

    const times = buildReminderSchedule(settings, options.now ?? new Date(), {
      skipToday: options.goalReachedToday ?? false,
      horizonDays: REMINDER_HORIZON_DAYS,
    });

    const notifications: ReminderNotification[] = times.map((at) => ({
      id: reminderNotificationId(at),
      at,
      title: t('notifications.title'),
      body: t('notifications.body'),
    }));

    await scheduler.schedule(notifications);
    return true;
  } catch (error) {
    console.warn('[glubly] Unable to schedule hydration reminders', error);
    return false;
  }
}
