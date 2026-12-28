import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DB_NAME, closeDatabase } from '@/services/local/database';
import {
  createDefaultPreferences,
  LocalStore,
  META_PREFER_REMOTE_PREFS,
} from '@/services/local/localStore';
import { GUEST_OWNER_ID, type Preferences, type WaterEntry } from '@/types/models';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_USER_ID = '22222222-2222-4222-8222-222222222222';

async function resetDatabase(): Promise<void> {
  await closeDatabase();
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error('Failed to delete database'));
    request.onblocked = () => resolve();
  });
}

function makeEntry(overrides: Partial<WaterEntry> = {}): WaterEntry {
  const timestamp = '2026-12-27T10:00:00.000Z';
  return {
    id: 'entry-1',
    ownerId: GUEST_OWNER_ID,
    amountMl: 250,
    consumedAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
    syncStatus: 'pending',
    ...overrides,
  };
}

describe('LocalStore', () => {
  let store: LocalStore;

  beforeEach(async () => {
    await resetDatabase();
    store = new LocalStore();
  });

  afterEach(async () => {
    await closeDatabase();
  });

  it('creates and persists default guest preferences on first launch', async () => {
    const now = new Date('2026-12-27T10:00:00.000Z');
    const created = await store.ensurePreferences(now);

    expect(created.id).toBe('preferences');
    expect(created.ownerId).toBe(GUEST_OWNER_ID);
    expect(created.dailyGoalMl).toBe(2000);
    expect(created.onboardingCompleted).toBe(false);
    expect(created.theme).toBe('auto');
    expect(created.reminders.enabled).toBe(false);
    expect(created.reminders.frequency).toBe('interval');
    expect(created.reminders.days).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(created.updatedAt).toBe(now.toISOString());
    expect(created.dirty).toBe(false);

    // A later launch reads the persisted record instead of recreating defaults.
    await store.putPreferences({ ...created, displayName: 'Ana', dailyGoalMl: 2500 });
    const reloaded = await store.ensurePreferences(new Date('2026-12-28T10:00:00.000Z'));
    expect(reloaded.displayName).toBe('Ana');
    expect(reloaded.dailyGoalMl).toBe(2500);
  });

  it('stores, updates and reads entries by id', async () => {
    await store.putEntries([makeEntry(), makeEntry({ id: 'entry-2', amountMl: 500 })]);
    await store.putEntry(makeEntry({ id: 'entry-2', amountMl: 350, syncStatus: 'synced' }));

    const entries = await store.getEntries();
    expect(entries).toHaveLength(2);
    expect(entries.find((entry) => entry.id === 'entry-2')?.amountMl).toBe(350);
    expect((await store.getEntry('entry-2'))?.syncStatus).toBe('synced');
    expect(await store.getEntry('missing')).toBeNull();
  });

  it('persists metadata values', async () => {
    expect(await store.getMeta('lastSyncedAt')).toBeNull();
    await store.setMeta('lastSyncedAt', '2026-12-27T12:00:00.000Z');
    expect(await store.getMeta('lastSyncedAt')).toBe('2026-12-27T12:00:00.000Z');
    await store.setMeta('lastSyncedAt', '2026-12-27T13:00:00.000Z');
    expect(await store.getMeta('lastSyncedAt')).toBe('2026-12-27T13:00:00.000Z');
    await store.deleteMeta('lastSyncedAt');
    expect(await store.getMeta('lastSyncedAt')).toBeNull();
  });

  it('adopts guest entries and preferences when signing in', async () => {
    const guestPrefs: Preferences = {
      ...createDefaultPreferences(new Date('2026-12-27T09:00:00.000Z')),
      displayName: 'Convidada',
      onboardingCompleted: true,
      dailyGoalMl: 2500,
    };
    await store.putPreferences(guestPrefs);
    await store.putEntries([
      makeEntry(),
      makeEntry({
        id: 'entry-tombstone',
        deletedAt: '2026-12-27T10:05:00.000Z',
        syncStatus: 'pending',
      }),
      makeEntry({ id: 'entry-other', ownerId: OTHER_USER_ID, syncStatus: 'synced' }),
    ]);

    await store.adoptGuestDataForUser(USER_ID);

    const entries = await store.getEntries();
    const byId = new Map(entries.map((entry) => [entry.id, entry]));
    expect(byId.get('entry-1')?.ownerId).toBe(USER_ID);
    expect(byId.get('entry-1')?.syncStatus).toBe('pending');
    expect(byId.get('entry-tombstone')?.ownerId).toBe(USER_ID);
    expect(byId.get('entry-tombstone')?.deletedAt).toBe('2026-12-27T10:05:00.000Z');
    expect(byId.get('entry-other')?.ownerId).toBe(OTHER_USER_ID);

    const prefs = await store.getPreferences();
    expect(prefs?.ownerId).toBe(USER_ID);
    expect(prefs?.dirty).toBe(true);
    expect(prefs?.dailyGoalMl).toBe(2500);
    expect(await store.getMeta(META_PREFER_REMOTE_PREFS)).toBe('1');
  });

  it('keeps account-owned preferences untouched when adopting', async () => {
    const accountPrefs: Preferences = {
      ...createDefaultPreferences(new Date('2026-12-27T09:00:00.000Z')),
      ownerId: USER_ID,
      dailyGoalMl: 3000,
      dirty: false,
    };
    await store.putPreferences(accountPrefs);

    await store.adoptGuestDataForUser(USER_ID);

    const prefs = await store.getPreferences();
    expect(prefs?.ownerId).toBe(USER_ID);
    expect(prefs?.dirty).toBe(false);
    expect(prefs?.dailyGoalMl).toBe(3000);
    expect(await store.getMeta(META_PREFER_REMOTE_PREFS)).toBeNull();
  });

  it('resets everything back to a fresh guest workspace on sign-out', async () => {
    await store.putPreferences({
      ...createDefaultPreferences(new Date('2026-12-27T09:00:00.000Z')),
      ownerId: USER_ID,
      displayName: 'Ana',
      onboardingCompleted: true,
      dirty: false,
    });
    await store.putEntries([
      makeEntry({ id: 'entry-a', ownerId: USER_ID, syncStatus: 'synced' }),
      makeEntry({ id: 'entry-b', ownerId: USER_ID, syncStatus: 'pending' }),
    ]);
    await store.setMeta('lastSyncedAt', '2026-12-27T12:00:00.000Z');
    await store.setMeta(META_PREFER_REMOTE_PREFS, '1');

    const now = new Date('2026-12-27T15:00:00.000Z');
    const fresh = await store.resetToGuest(now);

    expect(fresh.ownerId).toBe(GUEST_OWNER_ID);
    expect(fresh.dailyGoalMl).toBe(2000);
    expect(fresh.onboardingCompleted).toBe(false);
    expect(fresh.dirty).toBe(false);
    expect(await store.getEntries()).toEqual([]);
    expect(await store.getMeta('lastSyncedAt')).toBeNull();
    expect(await store.getMeta(META_PREFER_REMOTE_PREFS)).toBeNull();
    expect(await store.getPreferences()).toEqual(fresh);
  });
});
