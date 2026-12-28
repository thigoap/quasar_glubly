import type { User } from '@supabase/supabase-js';
import { onReminderRefreshRequested, requestReminderRefresh } from '@/services/appEvents';
import { localStore } from '@/services/local/localStore';
import { refreshReminders } from '@/services/reminders/reminderCoordinator';
import { setAuthChangeHandler, useAuthStore, type AuthChangeSource } from '@/stores/auth';
import { useHydrationStore } from '@/stores/hydration';
import { usePreferencesStore } from '@/stores/preferences';
import { useSyncStore } from '@/stores/sync';
import { GUEST_OWNER_ID } from '@/types/models';

async function adoptOrResetForUser(user: User): Promise<void> {
  const preferencesStore = usePreferencesStore();
  const hydrationStore = useHydrationStore();
  const syncStore = useSyncStore();

  await preferencesStore.reloadFromLocal();
  await hydrationStore.reloadFromLocal();
  const currentOwner = preferencesStore.preferences.ownerId;

  if (currentOwner !== user.id) {
    if (currentOwner !== GUEST_OWNER_ID) {
      // Data belongs to a different account: never leak it into this account.
      await localStore.resetToGuest();
      await preferencesStore.reloadFromLocal();
      await hydrationStore.reloadFromLocal();
    }
    // Reassign guest records to the authenticated user and mark them pending.
    await localStore.adoptGuestDataForUser(user.id);
    await preferencesStore.reloadFromLocal();
    await hydrationStore.reloadFromLocal();
    requestReminderRefresh();
  }

  await syncStore.syncNow();
}

async function handleAuthChange(user: User | null, source: AuthChangeSource): Promise<void> {
  if (user) {
    await adoptOrResetForUser(user);
    return;
  }

  const preferencesStore = usePreferencesStore();
  const hydrationStore = useHydrationStore();
  const syncStore = useSyncStore();

  if (source === 'EXPLICIT_SIGN_OUT') {
    await localStore.resetToGuest();
    await preferencesStore.reloadFromLocal();
    await hydrationStore.reloadFromLocal();
    syncStore.resetState();
    requestReminderRefresh();
    return;
  }

  // Session expired/revoked without an explicit sign-out: keep local data usable
  // and ask the user to sign in again from the banner/settings screen.
  const hasAccountData =
    preferencesStore.preferences.ownerId !== GUEST_OWNER_ID ||
    hydrationStore.entries.some((entry) => entry.ownerId !== GUEST_OWNER_ID);
  if (hasAccountData) syncStore.markAuthExpired();
}

/**
 * Boots the local-first app: loads local data, restores the Supabase session,
 * wires lifecycle listeners and schedules reminders.
 */
export async function initApp(): Promise<void> {
  const preferencesStore = usePreferencesStore();
  const hydrationStore = useHydrationStore();
  const syncStore = useSyncStore();

  await preferencesStore.load();
  await hydrationStore.load();
  await syncStore.init();

  onReminderRefreshRequested(() => {
    void refreshReminders();
  });

  setAuthChangeHandler(handleAuthChange);

  const authStore = useAuthStore();
  await authStore.initialize();
  if (!authStore.user && syncStore.state === 'idle') syncStore.state = 'guest';

  await refreshReminders();
}
