import { DEFAULT_DAILY_GOAL_ML } from '@/domain/hydration';
import { GUEST_OWNER_ID, type Preferences, type WaterEntry } from '@/types/models';
import {
  STORE_ENTRIES,
  STORE_META,
  STORE_PREFERENCES,
  withStore,
  withTransaction,
} from './database';

export const META_LAST_SYNCED_AT = 'lastSyncedAt';
export const META_PREFER_REMOTE_PREFS = 'preferRemotePreferences';
export const EPOCH_ISO = '1970-01-01T00:00:00.000Z';

interface MetaRecord {
  key: string;
  value: string;
}

export function getDeviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/** Fresh guest preferences. Reminders are metric-only (ml) and use local device time. */
export function createDefaultPreferences(now: Date = new Date()): Preferences {
  return {
    id: 'preferences',
    ownerId: GUEST_OWNER_ID,
    displayName: '',
    dailyGoalMl: DEFAULT_DAILY_GOAL_ML,
    onboardingCompleted: false,
    theme: 'auto',
    reminders: {
      enabled: false,
      startTime: '08:00',
      endTime: '22:00',
      frequency: 'interval',
      intervalMinutes: 60,
      fixedTimes: ['09:00', '12:00', '15:00', '18:00', '21:00'],
      days: [0, 1, 2, 3, 4, 5, 6],
    },
    timezone: getDeviceTimezone(),
    updatedAt: now.toISOString(),
    dirty: false,
  };
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

/**
 * IndexedDB structured clone rejects Vue/Pinia reactive Proxies (including
 * nested ones such as `preferences.reminders`). All persisted records are
 * plain JSON data, so a JSON round-trip strips proxies before `put`.
 */
function toPlainClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * High-level local-first repository. Every feature reads and writes here first;
 * Supabase is only contacted by the sync service.
 */
export class LocalStore {
  async getEntries(): Promise<WaterEntry[]> {
    const rows = await withStore<WaterEntry[]>(STORE_ENTRIES, 'readonly', (store) =>
      store.getAll(),
    );
    return rows;
  }

  async getEntry(id: string): Promise<WaterEntry | null> {
    const row = await withStore<WaterEntry | undefined>(STORE_ENTRIES, 'readonly', (store) =>
      store.get(id),
    );
    return row ?? null;
  }

  async putEntry(entry: WaterEntry): Promise<void> {
    await this.putEntries([entry]);
  }

  async putEntries(entries: readonly WaterEntry[]): Promise<void> {
    if (entries.length === 0) return;
    await withTransaction([STORE_ENTRIES], 'readwrite', async (transaction) => {
      const store = transaction.objectStore(STORE_ENTRIES);
      await Promise.all(entries.map((entry) => requestToPromise(store.put(toPlainClone(entry)))));
    });
  }

  async getPreferences(): Promise<Preferences | null> {
    const row = await withStore<Preferences | undefined>(STORE_PREFERENCES, 'readonly', (store) =>
      store.get('preferences'),
    );
    return row ?? null;
  }

  async putPreferences(preferences: Preferences): Promise<void> {
    await withStore(STORE_PREFERENCES, 'readwrite', (store) =>
      store.put(toPlainClone(preferences)),
    );
  }

  /** Returns persisted preferences, creating and persisting defaults on first launch. */
  async ensurePreferences(now: Date = new Date()): Promise<Preferences> {
    const existing = await this.getPreferences();
    if (existing) return existing;
    const defaults = createDefaultPreferences(now);
    await this.putPreferences(defaults);
    return defaults;
  }

  async getMeta(key: string): Promise<string | null> {
    const record = await withStore<MetaRecord | undefined>(STORE_META, 'readonly', (store) =>
      store.get(key),
    );
    return record?.value ?? null;
  }

  async setMeta(key: string, value: string): Promise<void> {
    await withStore(STORE_META, 'readwrite', (store) => store.put({ key, value }));
  }

  async deleteMeta(key: string): Promise<void> {
    await withStore(STORE_META, 'readwrite', (store) => store.delete(key));
  }

  /**
   * Reassigns guest-owned data to an authenticated user so it can be pushed to
   * Supabase. Existing account preferences from another device are preferred
   * over guest preferences when they exist (see META_PREFER_REMOTE_PREFS).
   */
  async adoptGuestDataForUser(userId: string): Promise<void> {
    const entries = await this.getEntries();
    // Guest records are never pushed while anonymous, so every guest-owned row
    // (including tombstones) is reassigned to the new account and queued.
    const guestEntries = entries.filter((entry) => entry.ownerId === GUEST_OWNER_ID);
    if (guestEntries.length > 0) {
      await this.putEntries(
        guestEntries.map((entry) => ({ ...entry, ownerId: userId, syncStatus: 'pending' })),
      );
    }

    const preferences = await this.getPreferences();
    if (preferences && preferences.ownerId === GUEST_OWNER_ID) {
      await this.putPreferences({ ...preferences, ownerId: userId, dirty: true });
      await this.setMeta(META_PREFER_REMOTE_PREFS, '1');
    }
  }

  /** Clears everything and returns a fresh guest workspace (used on sign-out). */
  async resetToGuest(now: Date = new Date()): Promise<Preferences> {
    const defaults = createDefaultPreferences(now);
    await withTransaction(
      [STORE_ENTRIES, STORE_PREFERENCES, STORE_META],
      'readwrite',
      async (transaction) => {
        await Promise.all([
          requestToPromise(transaction.objectStore(STORE_ENTRIES).clear()),
          requestToPromise(transaction.objectStore(STORE_PREFERENCES).clear()),
          requestToPromise(transaction.objectStore(STORE_META).clear()),
        ]);
        await requestToPromise(transaction.objectStore(STORE_PREFERENCES).put(defaults));
      },
    );
    return defaults;
  }
}

export const localStore = new LocalStore();
