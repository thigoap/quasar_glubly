export const GUEST_OWNER_ID = 'guest';

/** Local persistence state of a record with respect to Supabase. */
export type SyncStatus = 'pending' | 'synced' | 'error';

/** A single water intake record, stored locally first and synced later. */
export interface WaterEntry {
  id: string;
  /** `guest` while using guest mode, otherwise the Supabase user id. */
  ownerId: string;
  amountMl: number;
  /** UTC ISO timestamp of when the water was consumed. */
  consumedAt: string;
  /** UTC ISO timestamp of local creation. */
  createdAt: string;
  /** UTC ISO timestamp of the last local modification (used for last-write-wins). */
  updatedAt: string;
  /** UTC ISO timestamp of soft deletion, or null while active. */
  deletedAt: string | null;
  syncStatus: SyncStatus;
}

export type ReminderFrequency = 'interval' | 'fixed_times';

export interface ReminderSettings {
  enabled: boolean;
  /** Local time in `HH:mm` (24h). */
  startTime: string;
  /** Local time in `HH:mm` (24h). */
  endTime: string;
  frequency: ReminderFrequency;
  /** Used when frequency is `interval`. */
  intervalMinutes: number;
  /** Used when frequency is `fixed_times`. */
  fixedTimes: string[];
  /** Days of week, 0 = Sunday ... 6 = Saturday (local time). */
  days: number[];
}

export type ThemePreference = 'auto' | 'light' | 'dark';

/** Local user preferences (singleton record in IndexedDB). */
export interface Preferences {
  id: 'preferences';
  ownerId: string;
  displayName: string;
  dailyGoalMl: number;
  onboardingCompleted: boolean;
  theme: ThemePreference;
  reminders: ReminderSettings;
  /** IANA timezone of the device, e.g. `America/Sao_Paulo`. */
  timezone: string;
  /** UTC ISO timestamp of the last local change (used for last-write-wins). */
  updatedAt: string;
  /** True when the preferences still need to be pushed to Supabase. */
  dirty: boolean;
}

/** Row shape of `public.profiles`. */
export interface RemoteProfileRow {
  id: string;
  display_name: string;
  timezone: string;
  onboarding_completed: boolean;
  updated_at: string;
}

/** Row shape of `public.hydration_preferences`. */
export interface RemotePreferencesRow {
  user_id: string;
  daily_goal_ml: number;
  reminders_enabled: boolean;
  reminder_start_time: string;
  reminder_end_time: string;
  reminder_frequency: ReminderFrequency;
  reminder_interval_minutes: number;
  reminder_times: string[];
  reminder_days: number[];
  theme: ThemePreference;
  updated_at: string;
}

/** Row shape of `public.water_entries`. */
export interface RemoteWaterEntryRow {
  id: string;
  user_id: string;
  amount_ml: number;
  consumed_at: string;
  deleted_at: string | null;
  client_updated_at: string;
  created_at?: string;
  updated_at?: string;
}

export type SyncOutcome = 'synced' | 'guest' | 'offline' | 'auth_expired' | 'error';

export interface SyncResult {
  outcome: SyncOutcome;
  pushedEntries: number;
  pulledEntries: number;
  message?: string;
}
