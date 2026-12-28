import type { WaterEntry } from '@/types/models';

/** All quantities are metric: milliliters for water. */
export const DEFAULT_DAILY_GOAL_ML = 2000;
export const MIN_DAILY_GOAL_ML = 500;
export const MAX_DAILY_GOAL_ML = 10000;
export const MIN_ENTRY_ML = 100;
export const MAX_ENTRY_ML = 5000;
export const QUICK_ADD_AMOUNTS_ML = [150, 250, 350, 500] as const;

const pad2 = (value: number): string => String(value).padStart(2, '0');

/** Returns a `YYYY-MM-DD` key based on the device's local calendar date. */
export function toLocalDayKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Parses a day key into a local Date fixed at noon. Noon keeps the calendar
 * date stable across daylight-saving transitions.
 */
export function parseDayKey(dayKey: string): Date {
  const [year = 1970, month = 1, day = 1] = dayKey.split('-').map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

export function isValidDayKey(dayKey: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) return false;
  const date = parseDayKey(dayKey);
  return !Number.isNaN(date.getTime()) && toLocalDayKey(date) === dayKey;
}

/** Adds (or subtracts) calendar days in local time and returns the new day key. */
export function addDaysToDayKey(dayKey: string, days: number): string {
  const date = parseDayKey(dayKey);
  date.setDate(date.getDate() + days);
  return toLocalDayKey(date);
}

export function getTodayKey(now: Date = new Date()): string {
  return toLocalDayKey(now);
}

/** 0 = Sunday ... 6 = Saturday, in local time. */
export function getWeekday(dayKey: string): number {
  return parseDayKey(dayKey).getDay();
}

export function getActiveEntries(entries: readonly WaterEntry[]): WaterEntry[] {
  return entries.filter((entry) => entry.deletedAt === null);
}

/** Entries consumed on a local day, newest first. */
export function getEntriesForDay(entries: readonly WaterEntry[], dayKey: string): WaterEntry[] {
  return getActiveEntries(entries)
    .filter((entry) => toLocalDayKey(new Date(entry.consumedAt)) === dayKey)
    .sort((a, b) => {
      const byTime = b.consumedAt.localeCompare(a.consumedAt);
      return byTime !== 0 ? byTime : b.createdAt.localeCompare(a.createdAt);
    });
}

export function sumEntries(entries: readonly WaterEntry[]): number {
  return entries.reduce((total, entry) => total + entry.amountMl, 0);
}

export function getDailyTotals(entries: readonly WaterEntry[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const entry of getActiveEntries(entries)) {
    const key = toLocalDayKey(new Date(entry.consumedAt));
    totals[key] = (totals[key] ?? 0) + entry.amountMl;
  }
  return totals;
}

export function getDailyTotal(entries: readonly WaterEntry[], dayKey: string): number {
  return sumEntries(getEntriesForDay(entries, dayKey));
}

export function getRemainingMl(totalMl: number, goalMl: number): number {
  return Math.max(0, goalMl - totalMl);
}

/** Progress ratio clamped between 0 and 1. */
export function getProgress(totalMl: number, goalMl: number): number {
  if (goalMl <= 0) return 0;
  return Math.min(1, Math.max(0, totalMl / goalMl));
}

export function isGoalReached(totalMl: number, goalMl: number): boolean {
  return goalMl > 0 && totalMl >= goalMl;
}

/**
 * Counts consecutive days where the daily goal was reached.
 *
 * - If today's goal is already reached, today counts and the streak walks backwards.
 * - Otherwise the streak is still alive if yesterday was reached (today is in progress).
 * - Returns 0 when neither today nor yesterday reached the goal.
 */
export function calculateDailyStreak(
  entries: readonly WaterEntry[],
  dailyGoalMl: number,
  todayKey: string = getTodayKey(),
): number {
  if (dailyGoalMl <= 0) return 0;
  const totals = getDailyTotals(entries);

  let cursor = todayKey;
  if ((totals[cursor] ?? 0) < dailyGoalMl) {
    cursor = addDaysToDayKey(todayKey, -1);
    if ((totals[cursor] ?? 0) < dailyGoalMl) return 0;
  }

  let streak = 0;
  // Safety guard against pathological loops.
  while ((totals[cursor] ?? 0) >= dailyGoalMl && streak < 36500) {
    streak += 1;
    cursor = addDaysToDayKey(cursor, -1);
  }
  return streak;
}

/** Seven day keys of the week containing `dayKey`, starting on Sunday (pt-BR calendar). */
export function getWeekDayKeys(dayKey: string): string[] {
  const offset = getWeekday(dayKey);
  return Array.from({ length: 7 }, (_, index) => addDaysToDayKey(dayKey, index - offset));
}
