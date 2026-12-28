import { describe, expect, it } from 'vitest';
import {
  buildReminderSchedule,
  generateReminderTimesForDay,
  getNextReminderAt,
  MAX_REMINDERS_PER_DAY,
  reminderNotificationId,
  validateReminderSettings,
} from '@/domain/reminders';
import type { ReminderSettings } from '@/types/models';

function baseSettings(overrides: Partial<ReminderSettings> = {}): ReminderSettings {
  return {
    enabled: true,
    startTime: '08:00',
    endTime: '22:00',
    frequency: 'interval',
    intervalMinutes: 60,
    fixedTimes: ['09:00', '12:00', '18:00'],
    days: [0, 1, 2, 3, 4, 5, 6],
    ...overrides,
  };
}

function localDate(day: number, hours = 0, minutes = 0): Date {
  // December 2026: the 27th is a Sunday.
  return new Date(2026, 11, day, hours, minutes, 0, 0);
}

function timeLabels(dates: Date[]): string[] {
  return dates.map(
    (date) =>
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`,
  );
}

describe('validateReminderSettings', () => {
  it('accepts a valid interval schedule', () => {
    expect(validateReminderSettings(baseSettings())).toEqual([]);
  });

  it('accepts a valid fixed-times schedule', () => {
    expect(
      validateReminderSettings(
        baseSettings({ frequency: 'fixed_times', fixedTimes: ['08:00', '12:30', '22:00'] }),
      ),
    ).toEqual([]);
  });

  it('reports time window errors', () => {
    expect(validateReminderSettings(baseSettings({ startTime: '25:00' }))).toContain(
      'invalid_start_time',
    );
    expect(validateReminderSettings(baseSettings({ endTime: '9:00' }))).toContain(
      'invalid_end_time',
    );
    expect(
      validateReminderSettings(baseSettings({ startTime: '22:00', endTime: '08:00' })),
    ).toContain('end_before_start');
    expect(
      validateReminderSettings(baseSettings({ startTime: '08:00', endTime: '08:00' })),
    ).toContain('end_before_start');
  });

  it('requires at least one valid weekday', () => {
    expect(validateReminderSettings(baseSettings({ days: [] }))).toContain('no_days');
    expect(validateReminderSettings(baseSettings({ days: [1, 7] }))).toContain('no_days');
  });

  it('validates the interval bounds', () => {
    expect(validateReminderSettings(baseSettings({ intervalMinutes: 5 }))).toEqual([]);
    expect(validateReminderSettings(baseSettings({ intervalMinutes: 720 }))).toEqual([]);
    expect(validateReminderSettings(baseSettings({ intervalMinutes: 4 }))).toContain(
      'invalid_interval',
    );
    expect(validateReminderSettings(baseSettings({ intervalMinutes: 721 }))).toContain(
      'invalid_interval',
    );
  });

  it('validates fixed times', () => {
    const empty = baseSettings({ frequency: 'fixed_times', fixedTimes: [] });
    expect(validateReminderSettings(empty)).toContain('no_fixed_times');

    const invalid = baseSettings({ frequency: 'fixed_times', fixedTimes: ['09:00', '25:61'] });
    expect(validateReminderSettings(invalid)).toContain('invalid_fixed_time');

    const outsideStart = baseSettings({ frequency: 'fixed_times', fixedTimes: ['07:30'] });
    expect(validateReminderSettings(outsideStart)).toContain('fixed_time_outside_window');

    const outsideEnd = baseSettings({ frequency: 'fixed_times', fixedTimes: ['22:30'] });
    expect(validateReminderSettings(outsideEnd)).toContain('fixed_time_outside_window');
  });

  it('ignores interval / fixed-time rules that do not apply to the chosen frequency', () => {
    expect(
      validateReminderSettings(baseSettings({ frequency: 'interval', fixedTimes: [] })),
    ).toEqual([]);
    expect(
      validateReminderSettings(baseSettings({ frequency: 'fixed_times', intervalMinutes: 1 })),
    ).toEqual([]);
  });
});

describe('generateReminderTimesForDay', () => {
  it('expands interval reminders inclusively within the window', () => {
    const settings = baseSettings({ startTime: '08:00', endTime: '10:00', intervalMinutes: 60 });
    const times = generateReminderTimesForDay(localDate(27), settings);
    expect(times.map((date) => date.getHours())).toEqual([8, 9, 10]);
    expect(times.every((date) => date.getDate() === 27)).toBe(true);
  });

  it('returns only the configured fixed times inside the window, sorted and deduplicated', () => {
    const settings = baseSettings({
      frequency: 'fixed_times',
      startTime: '08:00',
      endTime: '20:00',
      fixedTimes: ['18:00', '09:00', '12:30', '09:00'],
    });
    const labels = generateReminderTimesForDay(localDate(27), settings).map(
      (date) => `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`,
    );
    expect(labels).toEqual(['9:00', '12:30', '18:00']);
  });

  it('skips disabled schedules, invalid schedules and unselected weekdays', () => {
    expect(generateReminderTimesForDay(localDate(27), baseSettings({ enabled: false }))).toEqual(
      [],
    );
    expect(
      generateReminderTimesForDay(
        localDate(27),
        baseSettings({ startTime: '22:00', endTime: '08:00' }),
      ),
    ).toEqual([]);
    // The 27th is Sunday (0); only Mondays are selected.
    expect(generateReminderTimesForDay(localDate(27), baseSettings({ days: [1] }))).toEqual([]);
    expect(generateReminderTimesForDay(localDate(28), baseSettings({ days: [1] })).length).toBe(15);
  });

  it('caps the daily reminders to a safe maximum', () => {
    const settings = baseSettings({
      startTime: '00:00',
      endTime: '23:59',
      intervalMinutes: 5,
    });
    expect(generateReminderTimesForDay(localDate(27), settings).length).toBe(MAX_REMINDERS_PER_DAY);
  });

  it('produces local times on the requested day', () => {
    const settings = baseSettings({
      frequency: 'fixed_times',
      fixedTimes: ['08:15'],
      days: [0],
    });
    const [reminder] = generateReminderTimesForDay(localDate(27), settings);
    expect(reminder).toBeInstanceOf(Date);
    expect(reminder?.getFullYear()).toBe(2026);
    expect(reminder?.getMonth()).toBe(11);
    expect(reminder?.getDate()).toBe(27);
    expect(reminder?.getHours()).toBe(8);
    expect(reminder?.getMinutes()).toBe(15);
    expect(reminder?.getSeconds()).toBe(0);
  });
});

describe('buildReminderSchedule', () => {
  it('returns only strictly future timestamps, starting today', () => {
    const now = localDate(27, 20, 30);
    const settings = baseSettings({ frequency: 'fixed_times', fixedTimes: ['09:00', '21:00'] });

    const schedule = buildReminderSchedule(settings, now, { horizonDays: 2 });
    expect(timeLabels(schedule)).toEqual([
      '2026-12-27 21:00',
      '2026-12-28 09:00',
      '2026-12-28 21:00',
    ]);
    expect(schedule.every((date) => date.getTime() > now.getTime())).toBe(true);
  });

  it('skips the rest of today when the daily goal was already reached', () => {
    const now = localDate(27, 10, 30);
    const settings = baseSettings({
      frequency: 'fixed_times',
      fixedTimes: ['09:00', '12:00', '18:00'],
    });

    const schedule = buildReminderSchedule(settings, now, {
      horizonDays: 2,
      skipToday: true,
    });
    expect(timeLabels(schedule)).toEqual([
      '2026-12-28 09:00',
      '2026-12-28 12:00',
      '2026-12-28 18:00',
    ]);
  });

  it('respects selected weekdays across the horizon', () => {
    const now = localDate(27, 0, 0);
    const settings = baseSettings({
      frequency: 'fixed_times',
      fixedTimes: ['08:00'],
      days: [1], // Mondays
    });
    // 7-day horizon from Sunday Dec 27 covers Monday Dec 28 only.
    const schedule = buildReminderSchedule(settings, now, { horizonDays: 7 });
    expect(timeLabels(schedule)).toEqual(['2026-12-28 08:00']);
  });

  it('returns nothing when reminders are disabled', () => {
    const now = localDate(27, 0, 0);
    expect(buildReminderSchedule(baseSettings({ enabled: false }), now)).toEqual([]);
    expect(getNextReminderAt(baseSettings({ enabled: false }), now)).toBeNull();
  });

  it('finds the next reminder with getNextReminderAt', () => {
    const now = localDate(27, 10, 30);
    const settings = baseSettings({
      frequency: 'fixed_times',
      fixedTimes: ['09:00', '12:00', '18:00'],
    });
    expect(timeLabels([getNextReminderAt(settings, now) as Date])).toEqual(['2026-12-27 12:00']);
    // With the rest of today skipped, the next reminder is tomorrow at 09:00.
    expect(timeLabels([getNextReminderAt(settings, now, { skipToday: true }) as Date])).toEqual([
      '2026-12-28 09:00',
    ]);
  });

  it('clamps the horizon between 1 and 14 days', () => {
    const now = localDate(27, 0, 0);
    const settings = baseSettings({
      frequency: 'fixed_times',
      fixedTimes: ['08:00'],
      days: [1],
    });
    const oneDay = buildReminderSchedule(settings, now, { horizonDays: 0 });
    expect(oneDay).toEqual([]);

    const manyDays = buildReminderSchedule(settings, now, { horizonDays: 100 });
    const nextWeeks = buildReminderSchedule(settings, now, { horizonDays: 14 });
    expect(timeLabels(manyDays)).toEqual(timeLabels(nextWeeks));
    expect(timeLabels(manyDays)).toEqual(['2026-12-28 08:00', '2027-01-04 08:00']);
  });
});

describe('reminderNotificationId', () => {
  it('is stable, positive and fits in a signed 32-bit integer', () => {
    const at = localDate(27, 21, 0);
    const id = reminderNotificationId(at);
    expect(id).toBe(reminderNotificationId(new Date(at.getTime())));
    expect(Number.isInteger(id)).toBe(true);
    expect(id).toBeGreaterThanOrEqual(0);
    expect(id).toBeLessThanOrEqual(2_147_483_647);
    expect(reminderNotificationId(localDate(27, 21, 1))).not.toBe(id);
  });
});
