import { describe, expect, it } from 'vitest';
import {
  combineDateWithTime,
  MAX_DISPLAY_NAME_LENGTH,
  parseMlInput,
  validateDisplayName,
  validateEntryMl,
  validateGoalMl,
  validateTimeString,
} from '@/utils/validation';

describe('parseMlInput', () => {
  it('parses plain and thousands-separated strings', () => {
    expect(parseMlInput('150')).toBe(150);
    expect(parseMlInput('1.500')).toBe(1500);
    expect(parseMlInput(' 2000 ')).toBe(2000);
    expect(parseMlInput('')).toBeNull();
    expect(parseMlInput('abc')).toBeNull();
    expect(parseMlInput('12,5')).toBe(13);
    expect(parseMlInput(null)).toBeNull();
  });

  it('rounds numeric values', () => {
    expect(parseMlInput(150.4)).toBe(150);
    expect(parseMlInput(Number.NaN)).toBeNull();
  });
});

describe('metric validation', () => {
  it('validates the daily goal range in milliliters', () => {
    expect(validateGoalMl(500).valid).toBe(true);
    expect(validateGoalMl(2000).valid).toBe(true);
    expect(validateGoalMl(10000).valid).toBe(true);
    expect(validateGoalMl(499).valid).toBe(false);
    expect(validateGoalMl(10001).valid).toBe(false);
    expect(validateGoalMl(2000.5).valid).toBe(false);
    expect(validateGoalMl(null).valid).toBe(false);
  });

  it('validates entry amounts in milliliters', () => {
    expect(validateEntryMl(100).valid).toBe(true);
    expect(validateEntryMl(150).valid).toBe(true);
    expect(validateEntryMl(5000).valid).toBe(true);
    expect(validateEntryMl(99).valid).toBe(false);
    expect(validateEntryMl(5001).valid).toBe(false);
    expect(validateEntryMl(null).valid).toBe(false);
  });

  it('validates optional display names', () => {
    expect(validateDisplayName('').valid).toBe(true);
    expect(validateDisplayName('a'.repeat(MAX_DISPLAY_NAME_LENGTH)).valid).toBe(true);
    expect(validateDisplayName('a'.repeat(MAX_DISPLAY_NAME_LENGTH + 1)).valid).toBe(false);
  });
});

describe('time helpers', () => {
  it('validates 24h time strings', () => {
    expect(validateTimeString('00:00').valid).toBe(true);
    expect(validateTimeString('23:59').valid).toBe(true);
    expect(validateTimeString('24:00').valid).toBe(false);
    expect(validateTimeString('9:00').valid).toBe(false);
    expect(validateTimeString('').valid).toBe(false);
  });

  it('combines a local calendar date with an HH:mm time', () => {
    const base = new Date(2026, 11, 27, 8, 45, 30, 0);
    const combined = combineDateWithTime(base, '21:15');
    expect(combined).not.toBeNull();
    expect(combined?.getFullYear()).toBe(2026);
    expect(combined?.getMonth()).toBe(11);
    expect(combined?.getDate()).toBe(27);
    expect(combined?.getHours()).toBe(21);
    expect(combined?.getMinutes()).toBe(15);
    expect(combined?.getSeconds()).toBe(0);

    expect(combineDateWithTime(base, '25:00')).toBeNull();
  });
});
