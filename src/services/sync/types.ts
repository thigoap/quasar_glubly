import type {
  Preferences,
  RemotePreferencesRow,
  RemoteProfileRow,
  RemoteWaterEntryRow,
  WaterEntry,
} from '@/types/models';

/** Error raised by a backend when the Supabase session is missing or expired. */
export class AuthExpiredError extends Error {
  constructor(message = 'The authentication session has expired') {
    super(message);
    this.name = 'AuthExpiredError';
  }
}

export type ProfilePayload = Omit<RemoteProfileRow, 'updated_at'>;
export type PreferencesPayload = Omit<RemotePreferencesRow, 'updated_at'>;

/** Remote operations required by the sync engine (implemented over Supabase). */
export interface SyncBackend {
  upsertProfile(profile: ProfilePayload): Promise<void>;
  upsertPreferences(preferences: PreferencesPayload): Promise<void>;
  fetchProfile(userId: string): Promise<RemoteProfileRow | null>;
  fetchPreferences(userId: string): Promise<RemotePreferencesRow | null>;
  upsertEntries(rows: RemoteWaterEntryRow[]): Promise<void>;
  fetchEntriesSince(userId: string, sinceIso: string): Promise<RemoteWaterEntryRow[]>;
}

/** Local persistence operations required by the sync engine. */
export interface SyncLocalRepository {
  getEntries(): Promise<WaterEntry[]>;
  putEntries(entries: WaterEntry[]): Promise<void>;
  getPreferences(): Promise<Preferences | null>;
  putPreferences(preferences: Preferences): Promise<void>;
  getMeta(key: string): Promise<string | null>;
  setMeta(key: string, value: string): Promise<void>;
}
