import type { ReminderSettings } from '@/types/models';

export const MIN_INTERVAL_MINUTES = 5;
export const MAX_INTERVAL_MINUTES = 720;
export const MAX_REMINDERS_PER_DAY = 96;
export const MAX_HORIZON_DAYS = 14;

export const REMINDER_INTERVAL_OPTIONS = [15, 30, 45, 60, 90, 120, 180, 240] as const;

export type ReminderValidationError =
  | 'invalid_start_time'
  | 'invalid_end_time'
  | 'end_before_start'
  | 'no_days'
  | 'invalid_interval'
  | 'no_fixed_times'
  | 'invalid_fixed_time'
  | 'fixed_time_outside_window';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidTime(value: string): boolean {
  return TIME_PATTERN.test(value);
}

export function timeToMinutes(time: string): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export function minutesToTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/** Returns the list of validation errors; an empty list means the schedule is valid. */
export function validateReminderSettings(settings: ReminderSettings): ReminderValidationError[] {
  const errors: ReminderValidationError[] = [];

  if (!isValidTime(settings.startTime)) errors.push('invalid_start_time');
  if (!isValidTime(settings.endTime)) errors.push('invalid_end_time');

  const timesValid = isValidTime(settings.startTime) && isValidTime(settings.endTime);
  const start = timeToMinutes(settings.startTime);
  const end = timeToMinutes(settings.endTime);
  if (timesValid && end <= start) errors.push('end_before_start');

  if (settings.days.length === 0) errors.push('no_days');
  if (settings.days.some((day) => !Number.isInteger(day) || day < 0 || day > 6)) {
    errors.push('no_days');
  }

  if (settings.frequency === 'interval') {
    if (
      !Number.isFinite(settings.intervalMinutes) ||
      settings.intervalMinutes < MIN_INTERVAL_MINUTES ||
      settings.intervalMinutes > MAX_INTERVAL_MINUTES
    ) {
      errors.push('invalid_interval');
    }
  } else {
    if (settings.fixedTimes.length === 0) {
      errors.push('no_fixed_times');
    }
    for (const time of settings.fixedTimes) {
      if (!isValidTime(time)) {
        errors.push('invalid_fixed_time');
        break;
      }
    }
    if (
      timesValid &&
      settings.fixedTimes.some((time) => {
        if (!isValidTime(time)) return false;
        const minutes = timeToMinutes(time);
        return minutes < start || minutes > end;
      })
    ) {
      errors.push('fixed_time_outside_window');
    }
  }

  return errors;
}

/**
 * Expands a reminder schedule into concrete local timestamps for the local day
 * containing `day`. Returns an empty list when disabled, invalid, or on days
 * that are not selected.
 */
export function generateReminderTimesForDay(day: Date, settings: ReminderSettings): Date[] {
  if (!settings.enabled) return [];
  if (validateReminderSettings(settings).length > 0) return [];
  if (!settings.days.includes(day.getDay())) return [];

  const start = timeToMinutes(settings.startTime);
  const end = timeToMinutes(settings.endTime);
  let minutesList: number[] = [];

  if (settings.frequency === 'fixed_times') {
    minutesList = settings.fixedTimes
      .map(timeToMinutes)
      .filter((minutes) => minutes >= start && minutes <= end);
  } else {
    for (let minutes = start; minutes <= end; minutes += settings.intervalMinutes) {
      minutesList.push(minutes);
      if (minutesList.length >= MAX_REMINDERS_PER_DAY) break;
    }
  }

  const uniqueSorted = Array.from(new Set(minutesList))
    .sort((a, b) => a - b)
    .slice(0, MAX_REMINDERS_PER_DAY);

  return uniqueSorted.map(
    (minutes) =>
      new Date(
        day.getFullYear(),
        day.getMonth(),
        day.getDate(),
        Math.floor(minutes / 60),
        minutes % 60,
        0,
        0,
      ),
  );
}

export interface ReminderScheduleOptions {
  /** Skip the rest of today (used when today's hydration goal is already reached). */
  skipToday?: boolean;
  /** How many local days to schedule ahead, starting today. Defaults to 7. */
  horizonDays?: number;
}

/**
 * Builds the upcoming local reminder timestamps from `now`, strictly in the future.
 */
export function buildReminderSchedule(
  settings: ReminderSettings,
  now: Date = new Date(),
  options: ReminderScheduleOptions = {},
): Date[] {
  if (!settings.enabled) return [];

  const horizonDays = Math.min(MAX_HORIZON_DAYS, Math.max(1, Math.floor(options.horizonDays ?? 7)));
  const result: Date[] = [];

  for (let offset = 0; offset < horizonDays; offset += 1) {
    if (offset === 0 && options.skipToday) continue;
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    for (const at of generateReminderTimesForDay(day, settings)) {
      if (at.getTime() > now.getTime()) result.push(at);
    }
  }

  return result;
}

export function getNextReminderAt(
  settings: ReminderSettings,
  now: Date = new Date(),
  options: ReminderScheduleOptions = {},
): Date | null {
  return buildReminderSchedule(settings, now, options)[0] ?? null;
}

/** Stable int32 id derived from a timestamp, accepted by Capacitor local notifications. */
export function reminderNotificationId(at: Date): number {
  // Keep within signed 32-bit positive range.
  return Math.abs(Math.floor(at.getTime() / 1000)) % 2147483647;
}
