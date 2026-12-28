import { acceptHMRUpdate, defineStore } from 'pinia';
import { requestReminderRefresh, requestSync } from '@/services/appEvents';
import { createDefaultPreferences, localStore } from '@/services/local/localStore';
import type { Preferences, ReminderSettings, ThemePreference } from '@/types/models';
import { validateDisplayName, validateGoalMl } from '@/utils/validation';

interface OnboardingResult {
  displayName: string;
  dailyGoalMl: number;
  reminders: ReminderSettings;
}

export const usePreferencesStore = defineStore('preferences', {
  state: () => ({
    preferences: createDefaultPreferences(),
    loaded: false,
  }),

  getters: {
    displayName: (state): string => state.preferences.displayName,
    dailyGoalMl: (state): number => state.preferences.dailyGoalMl,
    theme: (state): ThemePreference => state.preferences.theme,
    reminders: (state): ReminderSettings => state.preferences.reminders,
    onboardingCompleted: (state): boolean => state.preferences.onboardingCompleted,
    isGuestOwner: (state): boolean => state.preferences.ownerId === 'guest',
  },

  actions: {
    async load(): Promise<void> {
      this.preferences = await localStore.ensurePreferences();
      this.loaded = true;
    },

    /** Re-reads persisted preferences after a sync or account change. */
    async reloadFromLocal(): Promise<void> {
      this.preferences = await localStore.ensurePreferences();
    },

    async commit(patch: Partial<Omit<Preferences, 'id' | 'updatedAt'>>): Promise<Preferences> {
      const next: Preferences = {
        ...this.preferences,
        ...patch,
        id: 'preferences',
        updatedAt: new Date().toISOString(),
        dirty: patch.dirty ?? true,
      };
      this.preferences = next;
      await localStore.putPreferences(next);
      return next;
    },

    async setName(name: string): Promise<boolean> {
      const trimmed = name.trim();
      if (!validateDisplayName(trimmed).valid) return false;
      await this.commit({ displayName: trimmed });
      requestSync();
      return true;
    },

    async setDailyGoal(goalMl: number): Promise<boolean> {
      if (!validateGoalMl(goalMl).valid) return false;
      await this.commit({ dailyGoalMl: goalMl });
      requestReminderRefresh();
      requestSync();
      return true;
    },

    async setTheme(theme: ThemePreference): Promise<void> {
      if (theme === this.preferences.theme) return;
      await this.commit({ theme });
      requestSync();
    },

    async setReminders(reminders: ReminderSettings): Promise<void> {
      await this.commit({ reminders });
      requestReminderRefresh();
      requestSync();
    },

    async completeOnboarding(result: OnboardingResult): Promise<void> {
      const name = result.displayName.trim().slice(0, 60);
      const goal = validateGoalMl(result.dailyGoalMl).valid
        ? result.dailyGoalMl
        : this.preferences.dailyGoalMl;
      await this.commit({
        displayName: name,
        dailyGoalMl: goal,
        reminders: result.reminders,
        onboardingCompleted: true,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      });
      requestReminderRefresh();
      requestSync();
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(usePreferencesStore, import.meta.hot));
}
