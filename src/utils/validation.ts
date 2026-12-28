import {
  MAX_DAILY_GOAL_ML,
  MAX_ENTRY_ML,
  MIN_DAILY_GOAL_ML,
  MIN_ENTRY_ML,
} from '@/domain/hydration';

export const MAX_DISPLAY_NAME_LENGTH = 60;

export interface ValidationResult {
  valid: boolean;
  /** i18n key of the first error, if any. */
  errorKey?: string;
}

export function isFiniteInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

/** Accepts numeric strings with optional thousands separators (`1.500`, `1500`). */
export function parseMlInput(value: string | number | null | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value) : null;
  if (typeof value !== 'string') return null;
  const cleaned = value.trim().replace(/\./g, '').replace(',', '.');
  if (cleaned === '' || !/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? Math.round(parsed) : null;
}

export function validateGoalMl(value: number | null): ValidationResult {
  if (!isFiniteInteger(value) || value < MIN_DAILY_GOAL_ML || value > MAX_DAILY_GOAL_ML) {
    return { valid: false, errorKey: 'validation.goal_range' };
  }
  return { valid: true };
}

export function validateEntryMl(value: number | null): ValidationResult {
  if (!isFiniteInteger(value) || value < MIN_ENTRY_ML || value > MAX_ENTRY_ML) {
    return { valid: false, errorKey: 'validation.amount_range' };
  }
  return { valid: true };
}

export function validateDisplayName(value: string): ValidationResult {
  if (value.trim().length > MAX_DISPLAY_NAME_LENGTH) {
    return { valid: false, errorKey: 'validation.name_too_long' };
  }
  return { valid: true };
}

/** Validates a 24h time string (`HH:mm`). */
export function validateTimeString(value: string): ValidationResult {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    return { valid: false, errorKey: 'validation.time_invalid' };
  }
  return { valid: true };
}

/** Combines a local calendar date (from `base`) with an `HH:mm` time into a local Date. */
export function combineDateWithTime(base: Date, time: string): Date | null {
  if (!validateTimeString(time).valid) return null;
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return new Date(base.getFullYear(), base.getMonth(), base.getDate(), hours, minutes, 0, 0);
}
