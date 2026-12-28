import type {
  Preferences,
  ReminderSettings,
  RemotePreferencesRow,
  RemoteWaterEntryRow,
  WaterEntry,
} from '@/types/models';
import type { PreferencesPayload, ProfilePayload } from './types';

export function toPreferencesPayload(preferences: Preferences): PreferencesPayload {
  return {
    user_id: preferences.ownerId,
    daily_goal_ml: preferences.dailyGoalMl,
    reminders_enabled: preferences.reminders.enabled,
    reminder_start_time: preferences.reminders.startTime,
    reminder_end_time: preferences.reminders.endTime,
    reminder_frequency: preferences.reminders.frequency,
    reminder_interval_minutes: preferences.reminders.intervalMinutes,
    reminder_times: [...preferences.reminders.fixedTimes],
    reminder_days: [...preferences.reminders.days],
    theme: preferences.theme,
  };
}

export function toProfilePayload(preferences: Preferences): ProfilePayload {
  return {
    id: preferences.ownerId,
    display_name: preferences.displayName,
    timezone: preferences.timezone,
    onboarding_completed: preferences.onboardingCompleted,
  };
}

export function fromRemoteReminders(row: RemotePreferencesRow): ReminderSettings {
  return {
    enabled: row.reminders_enabled,
    startTime: row.reminder_start_time,
    endTime: row.reminder_end_time,
    frequency: row.reminder_frequency,
    intervalMinutes: row.reminder_interval_minutes,
    fixedTimes: [...row.reminder_times],
    days: [...row.reminder_days],
  };
}

export function toRemoteEntryRow(entry: WaterEntry, userId: string): RemoteWaterEntryRow {
  return {
    id: entry.id,
    user_id: userId,
    amount_ml: entry.amountMl,
    consumed_at: entry.consumedAt,
    deleted_at: entry.deletedAt,
    client_updated_at: entry.updatedAt,
  };
}

export function fromRemoteEntryRow(row: RemoteWaterEntryRow, userId: string): WaterEntry {
  return {
    id: row.id,
    ownerId: userId,
    amountMl: row.amount_ml,
    consumedAt: row.consumed_at,
    createdAt: row.created_at ?? row.consumed_at,
    updatedAt: row.client_updated_at,
    deletedAt: row.deleted_at,
    syncStatus: 'synced',
  };
}
