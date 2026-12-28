import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { AuthExpiredError, type SyncBackend } from '@/services/sync/types';
import type { ProfilePayload, PreferencesPayload } from '@/services/sync/types';
import type { RemotePreferencesRow, RemoteProfileRow, RemoteWaterEntryRow } from '@/types/models';
import type { Database } from './database.types';

const PAGE_SIZE = 500;

function isAuthFailure(error: PostgrestError): boolean {
  const code = error.code ?? '';
  const message = error.message ?? '';
  return (
    code === 'PGRST301' ||
    code === 'PGRST303' ||
    /jwt|token.*expired|invalid claim|not authenticated/i.test(message)
  );
}

function toBackendError(error: PostgrestError): Error {
  if (isAuthFailure(error)) return new AuthExpiredError(error.message);
  return new Error(error.message || 'Supabase request failed');
}

/**
 * Supabase implementation of the sync backend. All queries run under the
 * authenticated user's JWT and are additionally restricted by RLS policies.
 */
export class SupabaseSyncBackend implements SyncBackend {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async upsertProfile(profile: ProfilePayload): Promise<void> {
    const { error } = await this.client.from('profiles').upsert({
      id: profile.id,
      display_name: profile.display_name,
      timezone: profile.timezone,
      onboarding_completed: profile.onboarding_completed,
    });
    if (error) throw toBackendError(error);
  }

  async upsertPreferences(preferences: PreferencesPayload): Promise<void> {
    const { error } = await this.client.from('hydration_preferences').upsert(preferences);
    if (error) throw toBackendError(error);
  }

  async fetchProfile(userId: string): Promise<RemoteProfileRow | null> {
    const { data, error } = await this.client
      .from('profiles')
      .select('id, display_name, timezone, onboarding_completed, updated_at')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw toBackendError(error);
    return data ?? null;
  }

  async fetchPreferences(userId: string): Promise<RemotePreferencesRow | null> {
    const { data, error } = await this.client
      .from('hydration_preferences')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw toBackendError(error);
    return data ?? null;
  }

  async upsertEntries(rows: RemoteWaterEntryRow[]): Promise<void> {
    const payload = rows.map((row) => ({
      id: row.id,
      user_id: row.user_id,
      amount_ml: row.amount_ml,
      consumed_at: row.consumed_at,
      deleted_at: row.deleted_at,
      client_updated_at: row.client_updated_at,
    }));
    const { error } = await this.client.from('water_entries').upsert(payload, { onConflict: 'id' });
    if (error) throw toBackendError(error);
  }

  async fetchEntriesSince(userId: string, sinceIso: string): Promise<RemoteWaterEntryRow[]> {
    const rows: RemoteWaterEntryRow[] = [];
    let offset = 0;

    for (;;) {
      const { data, error } = await this.client
        .from('water_entries')
        .select('*')
        .eq('user_id', userId)
        .gte('updated_at', sinceIso)
        .order('updated_at', { ascending: true })
        .range(offset, offset + PAGE_SIZE - 1);
      if (error) throw toBackendError(error);

      const page = data ?? [];
      rows.push(...page);
      if (page.length < PAGE_SIZE) break;
      offset += PAGE_SIZE;
    }

    return rows;
  }
}
