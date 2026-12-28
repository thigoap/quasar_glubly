import { acceptHMRUpdate, defineStore } from 'pinia';
import { onSyncRequested, requestReminderRefresh } from '@/services/appEvents';
import { META_LAST_SYNCED_AT, localStore } from '@/services/local/localStore';
import { supabase } from '@/services/supabase/client';
import { SupabaseSyncBackend } from '@/services/supabase/syncBackend';
import { syncNow as runSync } from '@/services/sync/syncService';
import type { SyncOutcome, SyncResult } from '@/types/models';
import { useAuthStore } from './auth';
import { useHydrationStore } from './hydration';
import { usePreferencesStore } from './preferences';

export type SyncState = 'idle' | 'syncing' | SyncOutcome;

let listenersAttached = false;
let dayWatcherTimer: number | null = null;

export const useSyncStore = defineStore('sync', {
  state: (): { state: SyncState; lastSyncedAt: string | null; lastError: string } => ({
    state: 'idle',
    lastSyncedAt: null as string | null,
    lastError: '',
  }),

  getters: {
    isSyncing: (state): boolean => state.state === 'syncing',
    requiresReauth: (state): boolean => state.state === 'auth_expired',
    pendingCount(): number {
      return useHydrationStore().pendingCount;
    },
  },

  actions: {
    async init(): Promise<void> {
      this.lastSyncedAt = await localStore.getMeta(META_LAST_SYNCED_AT);
      if (!listenersAttached && typeof window !== 'undefined') {
        listenersAttached = true;

        onSyncRequested(() => {
          void this.syncNow();
        });

        window.addEventListener('online', () => {
          void this.syncNow();
        });

        window.addEventListener('offline', () => {
          if (this.state !== 'syncing' && this.state !== 'auth_expired') {
            this.state = useAuthStore().isAuthenticated ? 'offline' : 'guest';
          }
        });

        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState !== 'visible') return;
          const hydration = useHydrationStore();
          const rolledOver = hydration.refreshTodayKey();
          if (rolledOver) requestReminderRefresh();
          void this.syncNow();
        });

        if (dayWatcherTimer === null) {
          dayWatcherTimer = window.setInterval(() => {
            const hydration = useHydrationStore();
            if (hydration.refreshTodayKey()) {
              requestReminderRefresh();
              void this.syncNow();
            }
          }, 60_000);
        }
      }
    },

    resetState(): void {
      this.state = 'guest';
      this.lastSyncedAt = null;
      this.lastError = '';
    },

    markAuthExpired(): void {
      this.state = 'auth_expired';
      this.lastError = 'Session expired';
    },

    async syncNow(): Promise<SyncResult | null> {
      const auth = useAuthStore();
      if (!auth.configured || !auth.user || !supabase) {
        this.state = 'guest';
        return null;
      }
      if (this.state === 'syncing') return null;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        this.state = 'offline';
        return { outcome: 'offline', pushedEntries: 0, pulledEntries: 0 };
      }

      const preferencesStore = usePreferencesStore();
      const hydrationStore = useHydrationStore();
      const previousPrefsUpdatedAt = preferencesStore.preferences.updatedAt;

      this.state = 'syncing';
      this.lastError = '';

      const backend = new SupabaseSyncBackend(supabase);
      const result = await runSync({ userId: auth.user.id, isOnline: true }, localStore, backend);

      if (result.outcome === 'synced') {
        this.state = 'synced';
        this.lastSyncedAt = await localStore.getMeta(META_LAST_SYNCED_AT);
        await preferencesStore.reloadFromLocal();
        await hydrationStore.reloadFromLocal();
        if (preferencesStore.preferences.updatedAt !== previousPrefsUpdatedAt) {
          requestReminderRefresh();
        }
      } else if (result.outcome === 'auth_expired') {
        this.state = 'auth_expired';
        this.lastError = result.message ?? 'Session expired';
      } else {
        this.state = result.outcome;
        this.lastError = result.message ?? '';
      }

      return result;
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useSyncStore, import.meta.hot));
}
