import { describe, expect, it } from 'vitest';
import {
  EPOCH_ISO,
  META_LAST_SYNCED_AT,
  META_PREFER_REMOTE_PREFS,
} from '@/services/local/localStore';
import { syncNow } from '@/services/sync/syncService';
import {
  AuthExpiredError,
  type PreferencesPayload,
  type ProfilePayload,
  type SyncBackend,
  type SyncLocalRepository,
} from '@/services/sync/types';
import {
  GUEST_OWNER_ID,
  type Preferences,
  type RemotePreferencesRow,
  type RemoteProfileRow,
  type RemoteWaterEntryRow,
  type WaterEntry,
} from '@/types/models';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_USER_ID = '22222222-2222-4222-8222-222222222222';

// ---------------------------------------------------------------------------
// Test doubles
// ---------------------------------------------------------------------------

class MemoryLocalRepository implements SyncLocalRepository {
  entries = new Map<string, WaterEntry>();
  preferences: Preferences | null = null;
  meta = new Map<string, string>();

  constructor(
    seed: {
      entries?: WaterEntry[];
      preferences?: Preferences | null;
      meta?: Record<string, string>;
    } = {},
  ) {
    for (const entry of seed.entries ?? []) this.entries.set(entry.id, { ...entry });
    this.preferences = seed.preferences ? { ...seed.preferences } : null;
    for (const [key, value] of Object.entries(seed.meta ?? {})) this.meta.set(key, value);
  }

  getEntries(): Promise<WaterEntry[]> {
    return Promise.resolve([...this.entries.values()].map((entry) => ({ ...entry })));
  }

  putEntries(entries: WaterEntry[]): Promise<void> {
    for (const entry of entries) this.entries.set(entry.id, { ...entry });
    return Promise.resolve();
  }

  getPreferences(): Promise<Preferences | null> {
    return Promise.resolve(this.preferences ? { ...this.preferences } : null);
  }

  putPreferences(preferences: Preferences): Promise<void> {
    this.preferences = { ...preferences };
    return Promise.resolve();
  }

  getMeta(key: string): Promise<string | null> {
    return Promise.resolve(this.meta.get(key) ?? null);
  }

  setMeta(key: string, value: string): Promise<void> {
    this.meta.set(key, value);
    return Promise.resolve();
  }
}

class FakeBackend implements SyncBackend {
  profile: RemoteProfileRow | null = null;
  preferences: RemotePreferencesRow | null = null;
  entries = new Map<string, RemoteWaterEntryRow>();
  upsertProfileCalls = 0;
  upsertPreferencesCalls = 0;
  upsertEntriesCalls = 0;
  failWith: Error | null = null;
  private clock = Date.parse('2026-12-27T12:00:00.000Z');

  private assertHealthy(): void {
    if (this.failWith) throw this.failWith;
  }

  private tick(): string {
    this.clock += 1000;
    return new Date(this.clock).toISOString();
  }

  upsertProfile(profile: ProfilePayload): Promise<void> {
    this.assertHealthy();
    this.upsertProfileCalls += 1;
    this.profile = { ...profile, updated_at: this.tick() };
    return Promise.resolve();
  }

  upsertPreferences(preferences: PreferencesPayload): Promise<void> {
    this.assertHealthy();
    this.upsertPreferencesCalls += 1;
    const stamp = this.tick();
    this.preferences = {
      ...preferences,
      updated_at: stamp,
    };
    return Promise.resolve();
  }

  fetchProfile(userId: string): Promise<RemoteProfileRow | null> {
    this.assertHealthy();
    if (!this.profile || this.profile.id !== userId) return Promise.resolve(null);
    return Promise.resolve({ ...this.profile });
  }

  fetchPreferences(userId: string): Promise<RemotePreferencesRow | null> {
    this.assertHealthy();
    if (!this.preferences || this.preferences.user_id !== userId) return Promise.resolve(null);
    return Promise.resolve({
      ...this.preferences,
      reminder_times: [...this.preferences.reminder_times],
      reminder_days: [...this.preferences.reminder_days],
    });
  }

  upsertEntries(rows: RemoteWaterEntryRow[]): Promise<void> {
    this.assertHealthy();
    this.upsertEntriesCalls += 1;
    const stamp = this.tick();
    for (const row of rows) {
      const existing = this.entries.get(row.id);
      this.entries.set(row.id, {
        ...row,
        created_at: existing?.created_at ?? stamp,
        updated_at: stamp,
      });
    }
    return Promise.resolve();
  }

  fetchEntriesSince(userId: string, sinceIso: string): Promise<RemoteWaterEntryRow[]> {
    this.assertHealthy();
    const since = Date.parse(sinceIso);
    const rows = [...this.entries.values()]
      .filter((row) => {
        if (row.user_id !== userId) return false;
        return Date.parse(row.updated_at ?? row.client_updated_at) >= since;
      })
      .sort((a, b) => {
        const timeA = Date.parse(a.updated_at ?? a.client_updated_at);
        const timeB = Date.parse(b.updated_at ?? b.client_updated_at);
        return timeA - timeB;
      })
      .map((row) => ({ ...row }));
    return Promise.resolve(rows);
  }

  /** Test helper: inserts a remote row with explicit client and server timestamps. */
  seedEntry(row: RemoteWaterEntryRow): void {
    this.entries.set(row.id, { ...row });
  }
}

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function guestPreferences(overrides: Partial<Preferences> = {}): Preferences {
  return {
    id: 'preferences',
    ownerId: GUEST_OWNER_ID,
    displayName: 'Ana',
    dailyGoalMl: 2500,
    onboardingCompleted: true,
    theme: 'light',
    reminders: {
      enabled: true,
      startTime: '08:00',
      endTime: '22:00',
      frequency: 'interval',
      intervalMinutes: 60,
      fixedTimes: ['09:00'],
      days: [1, 2, 3, 4, 5],
    },
    timezone: 'America/Sao_Paulo',
    updatedAt: '2026-12-27T09:00:00.000Z',
    dirty: true,
    ...overrides,
  };
}

function accountPreferences(overrides: Partial<Preferences> = {}): Preferences {
  return guestPreferences({ ownerId: USER_ID, ...overrides });
}

function localEntry(overrides: Partial<WaterEntry> = {}): WaterEntry {
  const timestamp = '2026-12-27T10:00:00.000Z';
  return {
    id: 'entry-1',
    ownerId: GUEST_OWNER_ID,
    amountMl: 250,
    consumedAt: '2026-12-27T09:30:00.000Z',
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
    syncStatus: 'pending',
    ...overrides,
  };
}

function remoteProfile(overrides: Partial<RemoteProfileRow> = {}): RemoteProfileRow {
  return {
    id: USER_ID,
    display_name: 'Remota',
    timezone: 'Europe/Lisbon',
    onboarding_completed: true,
    updated_at: '2026-12-20T10:00:00.000Z',
    ...overrides,
  };
}

function remotePreferences(overrides: Partial<RemotePreferencesRow> = {}): RemotePreferencesRow {
  return {
    user_id: USER_ID,
    daily_goal_ml: 2000,
    reminders_enabled: false,
    reminder_start_time: '08:00',
    reminder_end_time: '22:00',
    reminder_frequency: 'interval',
    reminder_interval_minutes: 60,
    reminder_times: ['09:00', '12:00', '15:00', '18:00', '21:00'],
    reminder_days: [0, 1, 2, 3, 4, 5, 6],
    theme: 'dark',
    updated_at: '2026-12-20T10:00:00.000Z',
    ...overrides,
  };
}

/** Runs a first sync with guest preferences and one entry, returning both doubles. */
async function seedSyncedAccount(): Promise<{
  local: MemoryLocalRepository;
  backend: FakeBackend;
  watermark: string;
}> {
  const local = new MemoryLocalRepository({
    preferences: guestPreferences(),
    entries: [localEntry()],
  });
  const backend = new FakeBackend();
  const result = await syncNow({ userId: USER_ID }, local, backend);
  expect(result.outcome).toBe('synced');
  return { local, backend, watermark: local.meta.get(META_LAST_SYNCED_AT) ?? '' };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('syncNow', () => {
  it('is a no-op for guests and when offline', async () => {
    const backend = new FakeBackend();
    const local = new MemoryLocalRepository({ preferences: guestPreferences() });

    expect(await syncNow({ userId: null }, local, backend)).toEqual({
      outcome: 'guest',
      pushedEntries: 0,
      pulledEntries: 0,
    });
    expect(await syncNow({ userId: USER_ID, isOnline: false }, local, backend)).toEqual({
      outcome: 'offline',
      pushedEntries: 0,
      pulledEntries: 0,
    });
    expect(backend.upsertProfileCalls).toBe(0);
    expect(backend.upsertPreferencesCalls).toBe(0);
    expect(backend.upsertEntriesCalls).toBe(0);
  });

  it('migrates guest preferences and entries and is idempotent on retries', async () => {
    const local = new MemoryLocalRepository({
      preferences: guestPreferences(),
      entries: [
        localEntry(),
        localEntry({
          id: 'entry-2',
          amountMl: 500,
          deletedAt: '2026-12-27T10:05:00.000Z',
          updatedAt: '2026-12-27T10:05:00.000Z',
        }),
      ],
    });
    const backend = new FakeBackend();

    const first = await syncNow({ userId: USER_ID }, local, backend);
    expect(first).toMatchObject({ outcome: 'synced', pushedEntries: 2, pulledEntries: 0 });

    // Preferences and profile reach the backend mapped to the snake_case schema.
    expect(backend.upsertProfileCalls).toBe(1);
    expect(backend.profile).toMatchObject({
      id: USER_ID,
      display_name: 'Ana',
      timezone: 'America/Sao_Paulo',
      onboarding_completed: true,
    });
    expect(backend.upsertPreferencesCalls).toBe(1);
    expect(backend.preferences).toMatchObject({
      user_id: USER_ID,
      daily_goal_ml: 2500,
      reminders_enabled: true,
      reminder_start_time: '08:00',
      reminder_end_time: '22:00',
      reminder_frequency: 'interval',
      reminder_interval_minutes: 60,
      reminder_times: ['09:00'],
      reminder_days: [1, 2, 3, 4, 5],
      theme: 'light',
    });

    // Entries are reassigned to the account, synced and keep their tombstone.
    const localPrefs = await local.getPreferences();
    expect(localPrefs?.ownerId).toBe(USER_ID);
    expect(localPrefs?.dirty).toBe(false);
    const localEntries = await local.getEntries();
    expect(localEntries).toHaveLength(2);
    expect(localEntries.every((entry) => entry.ownerId === USER_ID)).toBe(true);
    expect(localEntries.every((entry) => entry.syncStatus === 'synced')).toBe(true);
    expect(localEntries.find((entry) => entry.id === 'entry-2')?.deletedAt).toBe(
      '2026-12-27T10:05:00.000Z',
    );
    expect(backend.entries.size).toBe(2);
    expect(backend.entries.get('entry-1')?.user_id).toBe(USER_ID);
    expect(backend.entries.get('entry-2')?.deleted_at).toBe('2026-12-27T10:05:00.000Z');

    // Retrying must not create duplicates or re-push already synced rows.
    const second = await syncNow({ userId: USER_ID }, local, backend);
    expect(second).toMatchObject({ outcome: 'synced', pushedEntries: 0, pulledEntries: 0 });
    expect(backend.upsertProfileCalls).toBe(1);
    expect(backend.upsertPreferencesCalls).toBe(1);
    expect(backend.upsertEntriesCalls).toBe(1);
    expect(backend.entries.size).toBe(2);
    expect(await local.getEntries()).toHaveLength(2);
  });

  it('pushes preferences when only the trigger-created profile exists remotely', async () => {
    const backend = new FakeBackend();
    backend.profile = remoteProfile({
      display_name: '',
      timezone: 'UTC',
      onboarding_completed: false,
      updated_at: '2026-12-27T12:00:00.000Z',
    });
    const local = new MemoryLocalRepository({
      preferences: accountPreferences({
        dirty: true,
        updatedAt: '2026-12-27T09:00:00.000Z',
      }),
    });

    const result = await syncNow({ userId: USER_ID }, local, backend);

    expect(result).toMatchObject({ outcome: 'synced', pushedEntries: 0, pulledEntries: 0 });
    expect(backend.upsertPreferencesCalls).toBe(1);
    expect(backend.preferences?.daily_goal_ml).toBe(2500);
    expect(backend.profile?.display_name).toBe('Ana');
    expect(backend.profile?.onboarding_completed).toBe(true);
    expect((await local.getPreferences())?.dirty).toBe(false);
  });

  it('adopts newer remote account preferences when local has no unsynced changes', async () => {
    const backend = new FakeBackend();
    backend.profile = remoteProfile({ updated_at: '2026-12-20T10:05:00.000Z' });
    backend.preferences = remotePreferences({
      daily_goal_ml: 1800,
      reminders_enabled: true,
      reminder_frequency: 'fixed_times',
      reminder_times: ['08:00', '20:00'],
      reminder_days: [1, 3, 5],
      reminder_interval_minutes: 45,
      theme: 'dark',
      updated_at: '2026-12-20T10:05:00.000Z',
    });
    const local = new MemoryLocalRepository({
      preferences: accountPreferences({ dirty: false, updatedAt: '2026-12-01T09:00:00.000Z' }),
    });

    const result = await syncNow({ userId: USER_ID }, local, backend);

    expect(result.outcome).toBe('synced');
    expect(backend.upsertProfileCalls).toBe(0);
    expect(backend.upsertPreferencesCalls).toBe(0);
    expect(await local.getPreferences()).toMatchObject({
      ownerId: USER_ID,
      displayName: 'Remota',
      dailyGoalMl: 1800,
      onboardingCompleted: true,
      theme: 'dark',
      timezone: 'Europe/Lisbon',
      dirty: false,
      updatedAt: '2026-12-20T10:05:00.000Z',
      reminders: {
        enabled: true,
        startTime: '08:00',
        endTime: '22:00',
        frequency: 'fixed_times',
        intervalMinutes: 45,
        fixedTimes: ['08:00', '20:00'],
        days: [1, 3, 5],
      },
    });
  });

  it('pushes local preference edits that are newer than the remote version', async () => {
    const backend = new FakeBackend();
    backend.profile = remoteProfile();
    backend.preferences = remotePreferences();
    const local = new MemoryLocalRepository({
      preferences: accountPreferences({
        dirty: true,
        dailyGoalMl: 3000,
        updatedAt: '2026-12-27T09:00:00.000Z',
      }),
    });

    const result = await syncNow({ userId: USER_ID }, local, backend);

    expect(result.outcome).toBe('synced');
    expect(backend.upsertProfileCalls).toBe(1);
    expect(backend.upsertPreferencesCalls).toBe(1);
    expect(backend.preferences?.daily_goal_ml).toBe(3000);
    const prefs = await local.getPreferences();
    expect(prefs?.dailyGoalMl).toBe(3000);
    expect(prefs?.dirty).toBe(false);
  });

  it('keeps remote preferences when a fresh guest migration joins an existing account', async () => {
    const backend = new FakeBackend();
    backend.profile = remoteProfile({
      display_name: 'Conta',
      updated_at: '2026-12-20T10:05:00.000Z',
    });
    backend.preferences = remotePreferences({
      daily_goal_ml: 1800,
      theme: 'dark',
      updated_at: '2026-12-20T10:05:00.000Z',
    });
    const local = new MemoryLocalRepository({
      preferences: guestPreferences({ displayName: 'Convidada', dailyGoalMl: 2500, dirty: true }),
      entries: [localEntry()],
      meta: { [META_PREFER_REMOTE_PREFS]: '1' },
    });

    const result = await syncNow({ userId: USER_ID }, local, backend);

    expect(result).toMatchObject({ outcome: 'synced', pushedEntries: 1, pulledEntries: 0 });
    expect(backend.upsertPreferencesCalls).toBe(0);
    expect(backend.upsertProfileCalls).toBe(0);
    expect(await local.getPreferences()).toMatchObject({
      ownerId: USER_ID,
      displayName: 'Conta',
      dailyGoalMl: 1800,
      theme: 'dark',
      dirty: false,
      updatedAt: '2026-12-20T10:05:00.000Z',
    });
    expect(local.meta.get(META_PREFER_REMOTE_PREFS)).toBe('0');

    // Guest entries are still migrated to the account.
    const entry = (await local.getEntries())[0];
    expect(entry?.ownerId).toBe(USER_ID);
    expect(entry?.syncStatus).toBe('synced');
    expect(backend.entries.get('entry-1')?.user_id).toBe(USER_ID);
  });

  it('pushes guest preferences when joining an account without remote preferences', async () => {
    const backend = new FakeBackend();
    backend.profile = remoteProfile({
      display_name: '',
      updated_at: '2026-12-27T12:00:00.000Z',
    });
    const local = new MemoryLocalRepository({
      preferences: guestPreferences({ dailyGoalMl: 2500, dirty: true }),
      meta: { [META_PREFER_REMOTE_PREFS]: '1' },
    });

    const result = await syncNow({ userId: USER_ID }, local, backend);

    expect(result.outcome).toBe('synced');
    expect(backend.upsertPreferencesCalls).toBe(1);
    expect(backend.preferences?.daily_goal_ml).toBe(2500);
    expect(backend.preferences?.reminder_days).toEqual([1, 2, 3, 4, 5]);
    expect(await local.getPreferences()).toMatchObject({
      ownerId: USER_ID,
      dailyGoalMl: 2500,
      dirty: false,
    });
    expect(local.meta.get(META_PREFER_REMOTE_PREFS)).toBe('0');
  });

  it('pulls new remote entries including rows created at the watermark timestamp', async () => {
    const { local, backend, watermark } = await seedSyncedAccount();
    expect(watermark).not.toBe('');

    backend.seedEntry({
      id: 'entry-remote',
      user_id: USER_ID,
      amount_ml: 400,
      consumed_at: '2026-12-27T15:00:00.000Z',
      deleted_at: null,
      client_updated_at: '2026-12-27T15:00:00.000Z',
      updated_at: '2026-12-27T12:10:00.000Z',
    });
    // Same server timestamp as the watermark (e.g. same database transaction).
    backend.seedEntry({
      id: 'entry-same-ts',
      user_id: USER_ID,
      amount_ml: 150,
      consumed_at: '2026-12-27T10:10:00.000Z',
      deleted_at: null,
      client_updated_at: '2026-12-27T10:10:00.000Z',
      updated_at: watermark,
    });
    // Another account's rows are never pulled.
    backend.seedEntry({
      id: 'entry-other-user',
      user_id: OTHER_USER_ID,
      amount_ml: 999,
      consumed_at: '2026-12-27T16:00:00.000Z',
      deleted_at: null,
      client_updated_at: '2026-12-27T16:00:00.000Z',
      updated_at: '2026-12-27T12:20:00.000Z',
    });

    const result = await syncNow({ userId: USER_ID }, local, backend);

    expect(result).toMatchObject({ outcome: 'synced', pushedEntries: 0, pulledEntries: 2 });
    const entries = local.entries;
    expect(entries.size).toBe(3);
    expect(entries.get('entry-remote')).toMatchObject({
      ownerId: USER_ID,
      amountMl: 400,
      syncStatus: 'synced',
    });
    expect(entries.get('entry-same-ts')).toMatchObject({ amountMl: 150, syncStatus: 'synced' });
    expect(entries.has('entry-other-user')).toBe(false);
    expect(local.meta.get(META_LAST_SYNCED_AT)).toBe('2026-12-27T12:10:00.000Z');

    // Nothing new on the next run.
    const third = await syncNow({ userId: USER_ID }, local, backend);
    expect(third).toMatchObject({ outcome: 'synced', pushedEntries: 0, pulledEntries: 0 });
  });

  it('lets a newer remote edit win over a synced local entry', async () => {
    const { local, backend } = await seedSyncedAccount();
    backend.seedEntry({
      id: 'entry-1',
      user_id: USER_ID,
      amount_ml: 400,
      consumed_at: '2026-12-27T09:30:00.000Z',
      deleted_at: null,
      client_updated_at: '2026-12-27T11:00:00.000Z',
      updated_at: '2026-12-27T12:05:00.000Z',
    });

    const result = await syncNow({ userId: USER_ID }, local, backend);

    expect(result).toMatchObject({ outcome: 'synced', pushedEntries: 0, pulledEntries: 1 });
    expect(local.entries.get('entry-1')).toMatchObject({
      amountMl: 400,
      updatedAt: '2026-12-27T11:00:00.000Z',
      syncStatus: 'synced',
    });
    expect(local.meta.get(META_LAST_SYNCED_AT)).toBe('2026-12-27T12:05:00.000Z');
  });

  it('keeps a newer pending local edit and pushes it over an older remote edit', async () => {
    const { local, backend } = await seedSyncedAccount();

    // Local offline edit (newer client timestamp).
    local.entries.set('entry-1', {
      ...(local.entries.get('entry-1') as WaterEntry),
      amountMl: 300,
      updatedAt: '2026-12-27T13:00:00.000Z',
      syncStatus: 'pending',
    });
    // Older edit made on another device.
    backend.seedEntry({
      id: 'entry-1',
      user_id: USER_ID,
      amount_ml: 350,
      consumed_at: '2026-12-27T09:30:00.000Z',
      deleted_at: null,
      client_updated_at: '2026-12-27T11:30:00.000Z',
      updated_at: '2026-12-27T12:04:00.000Z',
    });

    const result = await syncNow({ userId: USER_ID }, local, backend);

    expect(result).toMatchObject({ outcome: 'synced', pushedEntries: 1, pulledEntries: 0 });
    expect(local.entries.get('entry-1')).toMatchObject({
      amountMl: 300,
      updatedAt: '2026-12-27T13:00:00.000Z',
      syncStatus: 'synced',
    });
    expect(backend.entries.get('entry-1')).toMatchObject({
      amount_ml: 300,
      client_updated_at: '2026-12-27T13:00:00.000Z',
    });
  });

  it('propagates soft deletes to another device as tombstones', async () => {
    const { local: deviceA, backend } = await seedSyncedAccount();

    // Device B starts with the same synced state.
    const deviceB = new MemoryLocalRepository({
      preferences: await deviceA.getPreferences(),
      entries: await deviceA.getEntries(),
    });

    const deletedAt = '2026-12-27T14:00:00.000Z';
    deviceA.entries.set('entry-1', {
      ...(deviceA.entries.get('entry-1') as WaterEntry),
      deletedAt,
      updatedAt: deletedAt,
      syncStatus: 'pending',
    });
    const deleteResult = await syncNow({ userId: USER_ID }, deviceA, backend);
    expect(deleteResult).toMatchObject({ outcome: 'synced', pushedEntries: 1, pulledEntries: 0 });
    expect(backend.entries.get('entry-1')?.deleted_at).toBe(deletedAt);

    const pullResult = await syncNow({ userId: USER_ID }, deviceB, backend);
    expect(pullResult).toMatchObject({ outcome: 'synced', pushedEntries: 0, pulledEntries: 1 });
    expect(deviceB.entries.get('entry-1')).toMatchObject({
      deletedAt,
      updatedAt: deletedAt,
      syncStatus: 'synced',
    });
  });

  it('never pushes entries owned by another account', async () => {
    const local = new MemoryLocalRepository({
      preferences: accountPreferences({ dirty: true }),
      entries: [
        localEntry({ id: 'entry-guest', ownerId: GUEST_OWNER_ID }),
        localEntry({ id: 'entry-other', ownerId: OTHER_USER_ID }),
      ],
    });
    const backend = new FakeBackend();

    const result = await syncNow({ userId: USER_ID }, local, backend);

    expect(result).toMatchObject({ outcome: 'synced', pushedEntries: 1, pulledEntries: 0 });
    expect(backend.entries.has('entry-guest')).toBe(true);
    expect(backend.entries.get('entry-guest')?.user_id).toBe(USER_ID);
    expect(backend.entries.has('entry-other')).toBe(false);
    expect(local.entries.get('entry-other')?.ownerId).toBe(OTHER_USER_ID);
    expect(local.entries.get('entry-other')?.syncStatus).toBe('pending');
  });

  it('reports auth_expired without losing pending work, then resumes after re-auth', async () => {
    const local = new MemoryLocalRepository({
      preferences: guestPreferences(),
      entries: [localEntry()],
    });
    const backend = new FakeBackend();
    backend.failWith = new AuthExpiredError('JWT expired');

    const failed = await syncNow({ userId: USER_ID }, local, backend);

    expect(failed).toMatchObject({
      outcome: 'auth_expired',
      pushedEntries: 0,
      pulledEntries: 0,
      message: 'JWT expired',
    });
    expect(local.entries.get('entry-1')?.syncStatus).toBe('pending');
    expect(local.entries.get('entry-1')?.ownerId).toBe(GUEST_OWNER_ID);
    expect((await local.getPreferences())?.ownerId).toBe(GUEST_OWNER_ID);

    backend.failWith = null;
    const resumed = await syncNow({ userId: USER_ID }, local, backend);
    expect(resumed).toMatchObject({ outcome: 'synced', pushedEntries: 1, pulledEntries: 0 });
    expect(local.entries.get('entry-1')).toMatchObject({
      ownerId: USER_ID,
      syncStatus: 'synced',
    });
  });

  it('maps unexpected backend failures to the error outcome', async () => {
    const local = new MemoryLocalRepository({
      preferences: guestPreferences(),
      entries: [localEntry()],
    });
    const backend = new FakeBackend();
    backend.failWith = new Error('network down');

    const result = await syncNow({ userId: USER_ID }, local, backend);

    expect(result).toMatchObject({
      outcome: 'error',
      pushedEntries: 0,
      pulledEntries: 0,
      message: 'network down',
    });
    expect(local.entries.get('entry-1')?.syncStatus).toBe('pending');
    expect(local.meta.get(META_LAST_SYNCED_AT)).toBeUndefined();
    expect(EPOCH_ISO).toBe('1970-01-01T00:00:00.000Z');
  });

  it('starts pulling from the epoch on the first sync', async () => {
    const { local, backend, watermark } = await seedSyncedAccount();
    expect(watermark > EPOCH_ISO).toBe(true);

    // A device that has never synced receives every remote row.
    const fresh = new MemoryLocalRepository({
      preferences: accountPreferences({ dirty: false }),
    });
    const result = await syncNow({ userId: USER_ID }, fresh, backend);
    expect(result).toMatchObject({ outcome: 'synced', pushedEntries: 0, pulledEntries: 1 });
    expect(fresh.entries.get('entry-1')?.amountMl).toBe(250);
    expect(local.meta.get(META_LAST_SYNCED_AT)).toBe(watermark);
  });
});
