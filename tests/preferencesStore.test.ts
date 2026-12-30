import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DB_NAME, closeDatabase } from '@/services/local/database';
import { usePreferencesStore } from '@/stores/preferences';

async function resetDatabase(): Promise<void> {
  await closeDatabase();
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error('Failed to delete database'));
    request.onblocked = () => resolve();
  });
}

describe('preferences store persistence', () => {
  beforeEach(async () => {
    await resetDatabase();
    setActivePinia(createPinia());
  });

  afterEach(async () => {
    await closeDatabase();
  });

  it('persists name and daily goal across an app restart', async () => {
    const store = usePreferencesStore();
    await store.load();

    // Pinia state (including nested reminders) is reactive; IndexedDB must still
    // accept the write (regression: DataCloneError from putting Proxy objects).
    expect(await store.setName('  Ana  ')).toBe(true);
    expect(await store.setDailyGoal(2500)).toBe(true);

    // Simulate closing and reopening the app with a fresh Pinia instance.
    await closeDatabase();
    setActivePinia(createPinia());
    const reopened = usePreferencesStore();
    await reopened.load();

    expect(reopened.displayName).toBe('Ana');
    expect(reopened.dailyGoalMl).toBe(2500);
  });

  it('persists nested reminder settings across an app restart', async () => {
    const store = usePreferencesStore();
    await store.load();

    await store.setReminders({
      ...store.reminders,
      enabled: true,
      frequency: 'fixed_times',
      fixedTimes: ['08:00', '20:00'],
      days: [1, 3, 5],
    });
    expect(await store.setDailyGoal(2750)).toBe(true);

    await closeDatabase();
    setActivePinia(createPinia());
    const reopened = usePreferencesStore();
    await reopened.load();

    expect(reopened.dailyGoalMl).toBe(2750);
    expect(reopened.reminders).toMatchObject({
      enabled: true,
      frequency: 'fixed_times',
      fixedTimes: ['08:00', '20:00'],
      days: [1, 3, 5],
    });
  });
});
