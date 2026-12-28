import { applyReminderSchedule } from '@/services/notifications/reminderService';
import { useHydrationStore } from '@/stores/hydration';
import { usePreferencesStore } from '@/stores/preferences';

/**
 * Recomputes local reminders from the current preferences and today's progress.
 * Skips the rest of today when the daily goal has already been reached.
 */
export async function refreshReminders(now?: Date): Promise<boolean> {
  const preferences = usePreferencesStore();
  const hydration = useHydrationStore();
  return applyReminderSchedule(preferences.reminders, {
    goalReachedToday: hydration.goalReached,
    ...(now !== undefined ? { now } : {}),
  });
}
