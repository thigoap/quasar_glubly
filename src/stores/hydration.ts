import { acceptHMRUpdate, defineStore } from 'pinia';
import {
  calculateDailyStreak,
  getDailyTotals,
  getEntriesForDay,
  getProgress,
  getRemainingMl,
  getTodayKey,
  isGoalReached,
  sumEntries,
  toLocalDayKey,
} from '@/domain/hydration';
import { requestReminderRefresh, requestSync } from '@/services/appEvents';
import { localStore } from '@/services/local/localStore';
import type { WaterEntry } from '@/types/models';
import { generateUuid } from '@/utils/uuid';
import { validateEntryMl } from '@/utils/validation';
import { usePreferencesStore } from './preferences';

function sortEntries(entries: WaterEntry[]): WaterEntry[] {
  return entries.sort((a, b) => b.consumedAt.localeCompare(a.consumedAt));
}

export const useHydrationStore = defineStore('hydration', {
  state: () => ({
    entries: [] as WaterEntry[],
    todayKey: getTodayKey(),
    loaded: false,
  }),

  getters: {
    activeEntries: (state): WaterEntry[] => state.entries.filter((e) => e.deletedAt === null),
    todayEntries(): WaterEntry[] {
      return getEntriesForDay(this.entries, this.todayKey);
    },
    todayTotal(): number {
      return sumEntries(this.todayEntries);
    },
    dailyTotals: (state): Record<string, number> => getDailyTotals(state.entries),
    dailyGoalMl(): number {
      return usePreferencesStore().dailyGoalMl;
    },
    remainingMl(): number {
      return getRemainingMl(this.todayTotal, this.dailyGoalMl);
    },
    progress(): number {
      return getProgress(this.todayTotal, this.dailyGoalMl);
    },
    goalReached(): boolean {
      return isGoalReached(this.todayTotal, this.dailyGoalMl);
    },
    streak(): number {
      return calculateDailyStreak(this.entries, this.dailyGoalMl, this.todayKey);
    },
    pendingCount: (state): number =>
      state.entries.filter((entry) => entry.syncStatus !== 'synced').length,
    hasAnyHistory: (state): boolean => state.entries.some((entry) => entry.deletedAt === null),
  },

  actions: {
    async load(): Promise<void> {
      this.entries = sortEntries(await localStore.getEntries());
      this.todayKey = getTodayKey();
      this.loaded = true;
    },

    async reloadFromLocal(): Promise<void> {
      this.entries = sortEntries(await localStore.getEntries());
      this.todayKey = getTodayKey();
    },

    /** Re-evaluates the local calendar day; returns true when it rolled over. */
    refreshTodayKey(now: Date = new Date()): boolean {
      const key = toLocalDayKey(now);
      if (key === this.todayKey) return false;
      this.todayKey = key;
      return true;
    },

    afterHydrationChange(): void {
      requestReminderRefresh();
      requestSync();
    },

    async addEntry(amountMl: number, consumedAt: Date = new Date()): Promise<WaterEntry | null> {
      if (!validateEntryMl(amountMl).valid) return null;
      const prefs = usePreferencesStore();
      const timestamp = new Date().toISOString();
      const entry: WaterEntry = {
        id: generateUuid(),
        ownerId: prefs.preferences.ownerId,
        amountMl: Math.round(amountMl),
        consumedAt: consumedAt.toISOString(),
        createdAt: timestamp,
        updatedAt: timestamp,
        deletedAt: null,
        syncStatus: 'pending',
      };
      this.entries = sortEntries([...this.entries, entry]);
      this.refreshTodayKey();
      await localStore.putEntry(entry);
      this.afterHydrationChange();
      return entry;
    },

    async updateEntry(
      id: string,
      changes: { amountMl: number; consumedAt: Date },
    ): Promise<boolean> {
      if (!validateEntryMl(changes.amountMl).valid) return false;
      const existing = this.entries.find((entry) => entry.id === id && entry.deletedAt === null);
      if (!existing) return false;

      const updated: WaterEntry = {
        ...existing,
        amountMl: Math.round(changes.amountMl),
        consumedAt: changes.consumedAt.toISOString(),
        updatedAt: new Date().toISOString(),
        syncStatus: 'pending',
      };
      this.entries = sortEntries(this.entries.map((entry) => (entry.id === id ? updated : entry)));
      this.refreshTodayKey();
      await localStore.putEntry(updated);
      this.afterHydrationChange();
      return true;
    },

    /** Soft delete so the tombstone can be synchronized and the action undone. */
    async deleteEntry(id: string): Promise<WaterEntry | null> {
      const existing = this.entries.find((entry) => entry.id === id && entry.deletedAt === null);
      if (!existing) return null;

      const timestamp = new Date().toISOString();
      const deleted: WaterEntry = {
        ...existing,
        deletedAt: timestamp,
        updatedAt: timestamp,
        syncStatus: 'pending',
      };
      this.entries = this.entries.map((entry) => (entry.id === id ? deleted : entry));
      await localStore.putEntry(deleted);
      this.afterHydrationChange();
      return deleted;
    },

    async restoreEntry(id: string): Promise<boolean> {
      const existing = this.entries.find((entry) => entry.id === id && entry.deletedAt !== null);
      if (!existing) return false;

      const restored: WaterEntry = {
        ...existing,
        deletedAt: null,
        updatedAt: new Date().toISOString(),
        syncStatus: 'pending',
      };
      this.entries = sortEntries(this.entries.map((entry) => (entry.id === id ? restored : entry)));
      await localStore.putEntry(restored);
      this.afterHydrationChange();
      return true;
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useHydrationStore, import.meta.hot));
}
