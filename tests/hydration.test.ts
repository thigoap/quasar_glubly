import { describe, expect, it } from 'vitest';
import {
  addDaysToDayKey,
  calculateDailyStreak,
  getDailyTotals,
  getEntriesForDay,
  getProgress,
  getRemainingMl,
  getTodayKey,
  getWeekDayKeys,
  getWeekday,
  isGoalReached,
  isValidDayKey,
  parseDayKey,
  sumEntries,
  toLocalDayKey,
} from '@/domain/hydration';
import type { WaterEntry } from '@/types/models';

let sequence = 0;

function makeEntry(
  partial: Omit<Partial<WaterEntry>, 'consumedAt'> & { consumedAt: Date },
): WaterEntry {
  sequence += 1;
  const { consumedAt, ...overrides } = partial;
  const timestamp = consumedAt.toISOString();
  return {
    id: `entry-${sequence}`,
    ownerId: 'guest',
    amountMl: 250,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
    syncStatus: 'pending',
    ...overrides,
    consumedAt: timestamp,
  };
}

function localDate(year: number, month: number, day: number, hours = 12, minutes = 0): Date {
  return new Date(year, month - 1, day, hours, minutes, 0, 0);
}

describe('calendar day keys', () => {
  it('builds local day keys and parses them back', () => {
    const date = localDate(2026, 12, 27, 0, 5);
    expect(toLocalDayKey(date)).toBe('2026-12-27');
    expect(getTodayKey(date)).toBe('2026-12-27');

    const parsed = parseDayKey('2026-12-27');
    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(11);
    expect(parsed.getDate()).toBe(27);
    expect(parsed.getHours()).toBe(12);
  });

  it('validates day keys strictly', () => {
    expect(isValidDayKey('2026-12-27')).toBe(true);
    expect(isValidDayKey('2026-02-30')).toBe(false);
    expect(isValidDayKey('27-12-2026')).toBe(false);
    expect(isValidDayKey('')).toBe(false);
  });

  it('adds days across month and year boundaries', () => {
    expect(addDaysToDayKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToDayKey('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDaysToDayKey('2028-03-01', -1)).toBe('2028-02-29');
    expect(addDaysToDayKey('2026-12-27', 0)).toBe('2026-12-27');
  });

  it('returns the weekday with Sunday as 0', () => {
    expect(getWeekday('2026-12-27')).toBe(0);
    expect(getWeekday('2026-12-28')).toBe(1);
    expect(getWeekday('2027-01-02')).toBe(6);
  });

  it('returns the seven day keys of the week starting on Sunday', () => {
    expect(getWeekDayKeys('2026-12-27')).toEqual([
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
    // Wednesday belongs to the week that started on the previous Sunday.
    expect(getWeekDayKeys('2026-12-30')[0]).toBe('2026-12-27');
    expect(getWeekDayKeys('2026-12-30')).toHaveLength(7);
  });
});

describe('daily totals and entries', () => {
  it('groups entries by local calendar day and ignores tombstones', () => {
    const entries: WaterEntry[] = [
      makeEntry({ consumedAt: localDate(2026, 12, 27, 8, 0), amountMl: 250 }),
      makeEntry({ consumedAt: localDate(2026, 12, 27, 23, 30), amountMl: 500 }),
      makeEntry({ consumedAt: localDate(2026, 12, 28, 0, 15), amountMl: 150 }),
      makeEntry({
        consumedAt: localDate(2026, 12, 27, 10, 0),
        amountMl: 350,
        deletedAt: localDate(2026, 12, 27, 10, 5).toISOString(),
      }),
    ];

    expect(getDailyTotals(entries)).toEqual({
      '2026-12-27': 750,
      '2026-12-28': 150,
    });

    const today = getEntriesForDay(entries, '2026-12-27');
    expect(today.map((entry) => entry.amountMl)).toEqual([500, 250]);
    expect(sumEntries(today)).toBe(750);
    expect(getEntriesForDay(entries, '2026-12-31')).toEqual([]);
  });

  it('computes progress, remaining and goal status in metric units', () => {
    expect(getProgress(1000, 2000)).toBe(0.5);
    expect(getProgress(2500, 2000)).toBe(1);
    expect(getProgress(-10, 2000)).toBe(0);
    expect(getProgress(100, 0)).toBe(0);

    expect(getRemainingMl(750, 2000)).toBe(1250);
    expect(getRemainingMl(2300, 2000)).toBe(0);

    expect(isGoalReached(2000, 2000)).toBe(true);
    expect(isGoalReached(1999, 2000)).toBe(false);
    expect(isGoalReached(100, 0)).toBe(false);
  });
});

describe('calculateDailyStreak', () => {
  const goal = 2000;

  function dayEntries(dayKey: string, amountMl: number): WaterEntry[] {
    const day = parseDayKey(dayKey);
    return [
      makeEntry({
        consumedAt: localDate(day.getFullYear(), day.getMonth() + 1, day.getDate(), 9),
        amountMl,
      }),
    ];
  }

  it('returns 0 without any reached day', () => {
    expect(calculateDailyStreak([], goal, '2026-12-27')).toBe(0);
    expect(calculateDailyStreak(dayEntries('2026-12-27', 1200), goal, '2026-12-27')).toBe(0);
  });

  it('counts today when today reached and walks backwards', () => {
    const entries = [
      ...dayEntries('2026-12-25', 2100),
      ...dayEntries('2026-12-26', 2000),
      ...dayEntries('2026-12-27', 2600),
    ];
    expect(calculateDailyStreak(entries, goal, '2026-12-27')).toBe(3);
  });

  it('keeps the streak alive when yesterday was reached and today is in progress', () => {
    const entries = [
      ...dayEntries('2026-12-25', 2100),
      ...dayEntries('2026-12-26', 2000),
      ...dayEntries('2026-12-27', 500),
    ];
    expect(calculateDailyStreak(entries, goal, '2026-12-27')).toBe(2);
  });

  it('breaks the streak when neither today nor yesterday reached the goal', () => {
    const entries = [
      ...dayEntries('2026-12-24', 2500),
      ...dayEntries('2026-12-25', 2500),
      ...dayEntries('2026-12-26', 1999),
      ...dayEntries('2026-12-27', 1999),
    ];
    expect(calculateDailyStreak(entries, goal, '2026-12-27')).toBe(0);
  });

  it('accumulates multiple entries per day and ignores deleted ones', () => {
    const entries: WaterEntry[] = [
      makeEntry({ consumedAt: localDate(2026, 12, 26, 8), amountMl: 1200 }),
      makeEntry({ consumedAt: localDate(2026, 12, 26, 14), amountMl: 900 }),
      makeEntry({
        consumedAt: localDate(2026, 12, 26, 16),
        amountMl: 900,
        deletedAt: localDate(2026, 12, 26, 17).toISOString(),
      }),
      makeEntry({ consumedAt: localDate(2026, 12, 27, 8), amountMl: 2000 }),
    ];
    // Yesterday still has 2100 ml from active entries only; today is in progress.
    expect(calculateDailyStreak(entries, goal, '2026-12-27')).toBe(2);
  });

  it('returns 0 for a non-positive goal', () => {
    expect(calculateDailyStreak(dayEntries('2026-12-27', 2000), 0, '2026-12-27')).toBe(0);
  });
});
