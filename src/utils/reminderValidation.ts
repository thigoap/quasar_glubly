import { validateReminderSettings } from '@/domain/reminders';
import type { MessageKey } from '@/i18n';
import type { ReminderSettings } from '@/types/models';

const ERROR_MESSAGE_KEYS: Record<string, MessageKey> = {
  invalid_start_time: 'validation.invalid_start_time',
  invalid_end_time: 'validation.invalid_end_time',
  end_before_start: 'validation.end_before_start',
  no_days: 'validation.no_days',
  invalid_interval: 'validation.interval_range',
  no_fixed_times: 'validation.no_fixed_times',
  invalid_fixed_time: 'validation.invalid_fixed_time',
  fixed_time_outside_window: 'validation.fixed_time_outside',
};

/** Returns the i18n key of the first reminder schedule error, or null when valid. */
export function firstReminderErrorMessageKey(settings: ReminderSettings): MessageKey | null {
  const [firstError] = validateReminderSettings(settings);
  return firstError ? (ERROR_MESSAGE_KEYS[firstError] ?? null) : null;
}

export function isReminderSettingsValid(settings: ReminderSettings): boolean {
  return validateReminderSettings(settings).length === 0;
}
