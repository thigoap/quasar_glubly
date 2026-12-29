<script setup lang="ts">
import { Capacitor } from '@capacitor/core';
import { useQuasar } from 'quasar';
import { computed, ref, watch } from 'vue';
import ScheduleFields from '@/components/ScheduleFields.vue';
import { useReminderPermission } from '@/composables/useReminderPermission';
import { useSyncPresentation } from '@/composables/useSyncPresentation';
import { getNextReminderAt } from '@/domain/reminders';
import { t } from '@/i18n';
import { useAuthStore } from '@/stores/auth';
import { useHydrationStore } from '@/stores/hydration';
import { usePreferencesStore } from '@/stores/preferences';
import { useSyncStore } from '@/stores/sync';
import type { ReminderSettings, ThemePreference } from '@/types/models';
import { formatDateTimeShort, formatRelativeDayTime } from '@/utils/format';
import { isReminderSettingsValid } from '@/utils/reminderValidation';
import { parseMlInput, validateDisplayName, validateGoalMl } from '@/utils/validation';

const $q = useQuasar();
const auth = useAuthStore();
const preferences = usePreferencesStore();
const hydration = useHydrationStore();
const sync = useSyncStore();
const { ensurePermission } = useReminderPermission();
const syncPresentation = useSyncPresentation();

function cloneReminders(reminders: ReminderSettings): ReminderSettings {
  return {
    ...reminders,
    fixedTimes: [...reminders.fixedTimes],
    days: [...reminders.days],
  };
}

// --- Profile ---------------------------------------------------------------
const nameInput = ref(preferences.displayName);
const nameError = ref(false);

watch(
  () => preferences.displayName,
  (value) => {
    nameInput.value = value;
    nameError.value = false;
  },
);

async function saveName(): Promise<void> {
  const trimmed = nameInput.value.trim();
  if (!validateDisplayName(trimmed).valid) {
    nameError.value = true;
    return;
  }
  nameError.value = false;
  const saved = await preferences.setName(trimmed);
  if (saved) {
    $q.notify({ type: 'positive', message: t('settings.name_saved') });
  } else {
    nameError.value = true;
  }
}

// --- Daily goal ------------------------------------------------------------
const goalInput = ref(String(preferences.dailyGoalMl));
const goalError = ref(false);
const parsedGoal = computed(() => parseMlInput(goalInput.value));

watch(
  () => preferences.dailyGoalMl,
  (value) => {
    goalInput.value = String(value);
    goalError.value = false;
  },
);

function onGoalInput(value: string | number | null): void {
  goalInput.value = String(value ?? '')
    .replace(/\D/g, '')
    .slice(0, 5);
  goalError.value = false;
}

async function saveGoal(): Promise<void> {
  const parsed = parsedGoal.value;
  if (parsed === null || !validateGoalMl(parsed).valid) {
    goalError.value = true;
    return;
  }
  goalError.value = false;
  const saved = await preferences.setDailyGoal(parsed);
  if (saved) {
    $q.notify({ type: 'positive', message: t('settings.goal_saved') });
  } else {
    goalError.value = true;
  }
}

// --- Appearance ------------------------------------------------------------
const themeOptions: {
  value: ThemePreference;
  labelKey: 'settings.theme_auto' | 'settings.theme_light' | 'settings.theme_dark';
  icon: string;
}[] = [
  { value: 'auto', labelKey: 'settings.theme_auto', icon: 'brightness_auto' },
  { value: 'light', labelKey: 'settings.theme_light', icon: 'light_mode' },
  { value: 'dark', labelKey: 'settings.theme_dark', icon: 'dark_mode' },
];

function selectTheme(theme: ThemePreference): void {
  void preferences.setTheme(theme);
}

// --- Reminders -------------------------------------------------------------
const reminderDraft = ref<ReminderSettings>(cloneReminders(preferences.reminders));
const savingReminders = ref(false);
const isWebPlatform = !Capacitor.isNativePlatform();

watch(
  () => preferences.reminders,
  (value) => {
    reminderDraft.value = cloneReminders(value);
  },
);

const remindersValid = computed(() =>
  isReminderSettingsValid({ ...reminderDraft.value, enabled: true }),
);

const nextReminderText = computed(() => {
  const draft = reminderDraft.value;
  if (!draft.enabled || !remindersValid.value) return t('reminders.preview_none');
  if (hydration.goalReached) return t('reminders.preview_goal');
  const next = getNextReminderAt(draft, new Date(), { skipToday: false });
  return next
    ? t('reminders.preview_next', { when: formatRelativeDayTime(next) })
    : t('reminders.preview_none');
});

async function saveReminders(): Promise<void> {
  if (savingReminders.value) return;
  if (reminderDraft.value.enabled && !remindersValid.value) return;

  const candidate: ReminderSettings = {
    ...cloneReminders(reminderDraft.value),
    fixedTimes: [...reminderDraft.value.fixedTimes].sort(),
    days: [...reminderDraft.value.days].sort((a, b) => a - b),
  };

  savingReminders.value = true;
  try {
    if (candidate.enabled) {
      const granted = await ensurePermission();
      if (!granted) {
        reminderDraft.value = { ...reminderDraft.value, enabled: false };
        return;
      }
    }
    await preferences.setReminders(candidate);
    reminderDraft.value = candidate;
    $q.notify({
      type: 'positive',
      message: candidate.enabled
        ? t('notifications.saved_snackbar')
        : t('notifications.disabled_snackbar'),
    });
  } finally {
    savingReminders.value = false;
  }
}

// --- Account & sync --------------------------------------------------------
const initial = computed(() => {
  const source =
    preferences.displayName || auth.displayNameFromProvider || auth.email || t('app.name');
  return source.charAt(0).toUpperCase();
});

const lastSyncText = computed(() =>
  sync.lastSyncedAt
    ? t('sync.last_sync', { when: formatDateTimeShort(sync.lastSyncedAt) })
    : t('sync.never'),
);

const pendingText = computed(() =>
  sync.pendingCount > 0 ? t('sync.pending', { count: sync.pendingCount }) : t('sync.done'),
);

async function signIn(): Promise<void> {
  if (auth.signingIn) return;
  const result = await auth.signInWithGoogle();
  if (result.started) return;
  $q.notify({
    type: 'warning',
    message:
      result.message === 'not_configured'
        ? t('settings.sign_in_unavailable')
        : t('settings.sign_in_error'),
    multiLine: true,
    timeout: 5000,
  });
}

async function syncNow(): Promise<void> {
  const result = await sync.syncNow();
  if (!result) return;
  if (result.outcome === 'synced') {
    $q.notify({ type: 'positive', message: t('settings.sync_success') });
  } else if (result.outcome === 'auth_expired') {
    $q.notify({ type: 'warning', message: t('home.auth_expired'), multiLine: true });
  } else if (result.outcome === 'offline') {
    $q.notify({ type: 'warning', message: t('sync.offline'), multiLine: true });
  } else if (result.outcome === 'error') {
    $q.notify({ type: 'negative', message: t('sync.error'), multiLine: true });
  }
}

function confirmSignOut(): void {
  $q.dialog({
    title: t('settings.sign_out_title'),
    message: t('settings.sign_out_message'),
    persistent: true,
    cancel: { label: t('settings.sign_out_cancel'), flat: true, color: 'primary' },
    ok: { label: t('settings.sign_out_confirm'), unelevated: true, color: 'negative' },
  }).onOk(() => {
    void auth.signOut();
  });
}
</script>

<template>
  <q-page class="page-shell settings-page">
    <!-- <header class="page-head">
      <h3 class="page-head__title">{{ t('settings.title') }}</h3>
    </header> -->

    <!-- Profile -->
    <section class="surface-card card-section settings-section" aria-labelledby="settings-profile">
      <div class="settings-section__head">
        <span class="settings-section__icon" aria-hidden="true">
          <q-icon name="person" size="20px" />
        </span>
        <h4 id="settings-profile" class="section-title">{{ t('settings.profile_section') }}</h4>
      </div>

      <q-input
        v-model="nameInput"
        outlined
        class="settings-field"
        :label="t('settings.name_label')"
        :placeholder="t('settings.name_placeholder')"
        :hint="t('settings.name_helper')"
        :error="nameError"
        :error-message="t('validation.name_too_long')"
        maxlength="60"
        autocomplete="given-name"
        @update:model-value="nameError = false"
      />

      <q-btn
        unelevated
        no-caps
        color="primary"
        icon="check"
        class="settings-btn"
        :label="t('common.save')"
        @click="saveName"
      />
    </section>

    <!-- Daily goal -->
    <section class="surface-card card-section settings-section" aria-labelledby="settings-goal">
      <div class="settings-section__head">
        <span class="settings-section__icon" aria-hidden="true">
          <q-icon name="flag" size="20px" />
        </span>
        <h4 id="settings-goal" class="section-title">{{ t('settings.goal_section') }}</h4>
      </div>

      <q-input
        :model-value="goalInput"
        type="text"
        inputmode="numeric"
        outlined
        class="settings-field"
        :label="t('settings.goal_label')"
        :hint="t('settings.goal_helper')"
        :error="goalError"
        :error-message="t('validation.goal_range')"
        @update:model-value="onGoalInput"
      >
        <template #append>
          <span class="settings-field__unit">ml</span>
        </template>
      </q-input>

      <q-btn
        unelevated
        no-caps
        color="primary"
        icon="check"
        class="settings-btn"
        :label="t('common.save')"
        @click="saveGoal"
      />
    </section>

    <!-- Appearance -->
    <section class="surface-card card-section settings-section" aria-labelledby="settings-theme">
      <div class="settings-section__head">
        <span class="settings-section__icon" aria-hidden="true">
          <q-icon name="palette" size="20px" />
        </span>
        <h4 id="settings-theme" class="section-title">{{ t('settings.appearance_section') }}</h4>
      </div>

      <span class="settings-label">{{ t('settings.theme_label') }}</span>
      <div class="theme-options" role="group" :aria-label="t('settings.theme_label')">
        <button
          v-for="option in themeOptions"
          :key="option.value"
          type="button"
          class="theme-option"
          :class="{ 'is-active': preferences.theme === option.value }"
          :aria-pressed="preferences.theme === option.value"
          @click="selectTheme(option.value)"
        >
          <q-icon :name="option.icon" size="20px" />
          <span>{{ t(option.labelKey) }}</span>
        </button>
      </div>
    </section>

    <!-- Reminders -->
    <section
      class="surface-card card-section settings-section"
      aria-labelledby="settings-reminders"
    >
      <div class="settings-section__head">
        <span class="settings-section__icon" aria-hidden="true">
          <q-icon name="notifications_active" size="20px" />
        </span>
        <h4 id="settings-reminders" class="section-title">
          {{ t('settings.reminders_section') }}
        </h4>
      </div>

      <div class="reminder-toggle">
        <div class="reminder-toggle__text">
          <span class="reminder-toggle__label">{{ t('reminders.enable') }}</span>
          <span class="reminder-toggle__hint">{{ t('reminders.enable_hint') }}</span>
        </div>
        <q-toggle
          v-model="reminderDraft.enabled"
          color="primary"
          size="lg"
          :aria-label="t('reminders.enable')"
        />
      </div>

      <ScheduleFields v-if="reminderDraft.enabled" v-model="reminderDraft" />

      <div class="reminder-preview" :class="{ 'reminder-preview--muted': !reminderDraft.enabled }">
        <q-icon :name="reminderDraft.enabled ? 'alarm' : 'alarm_off'" size="18px" />
        <span>
          {{ reminderDraft.enabled ? nextReminderText : t('reminders.preview_none') }}
        </span>
      </div>

      <p class="reminder-note">
        {{ isWebPlatform ? t('reminders.web_note') : t('reminders.enable_hint') }}
      </p>

      <q-btn
        unelevated
        no-caps
        color="primary"
        icon="notifications"
        class="settings-btn"
        :label="savingReminders ? t('reminders.saving') : t('reminders.save')"
        :loading="savingReminders"
        :disable="reminderDraft.enabled && !remindersValid"
        @click="saveReminders"
      />
      <p class="reminder-save-hint">{{ t('reminders.save_hint') }}</p>
    </section>

    <!-- Account -->
    <section class="surface-card card-section settings-section" aria-labelledby="settings-account">
      <div class="settings-section__head">
        <span class="settings-section__icon" aria-hidden="true">
          <q-icon name="cloud" size="20px" />
        </span>
        <h4 id="settings-account" class="section-title">{{ t('settings.account_section') }}</h4>
      </div>

      <div v-if="!auth.isAuthenticated" class="account-guest">
        <div class="account-guest__avatar" aria-hidden="true">
          <q-icon name="person_outline" size="30px" />
        </div>
        <h3 class="account-guest__title">{{ t('settings.guest_title') }}</h3>
        <p class="account-guest__desc">{{ t('settings.guest_description') }}</p>
        <q-btn
          unelevated
          no-caps
          color="primary"
          icon="login"
          class="settings-btn settings-btn--wide"
          :label="auth.signingIn ? t('settings.signing_in') : t('settings.guest_sign_in')"
          :loading="auth.signingIn"
          :disable="!auth.configured || auth.signingIn"
          @click="signIn"
        />
        <p v-if="!auth.configured" class="settings-hint">
          {{ t('settings.sign_in_unavailable') }}
        </p>
      </div>

      <div v-else class="account-signed">
        <div class="account-identity">
          <span class="account-identity__avatar" aria-hidden="true">{{ initial }}</span>
          <div class="account-identity__text">
            <strong class="account-identity__name">
              {{ preferences.displayName || auth.displayNameFromProvider || t('app.name') }}
            </strong>
            <span class="account-identity__email">
              {{ t('settings.signed_in_as') }} {{ auth.email }}
            </span>
          </div>
        </div>

        <div class="sync-panel">
          <div class="sync-panel__row">
            <q-icon :name="syncPresentation.icon" :color="syncPresentation.color" size="22px" />
            <span class="sync-panel__state">{{ syncPresentation.label }}</span>
          </div>
          <p class="sync-panel__meta">{{ lastSyncText }}</p>
          <p class="sync-panel__meta">{{ pendingText }}</p>
          <p v-if="sync.state === 'error'" class="sync-panel__meta sync-panel__meta--error">
            {{ t('sync.error') }}
          </p>
          <q-btn
            outline
            no-caps
            color="primary"
            icon="sync"
            class="settings-btn"
            :label="t('settings.sync_now')"
            :loading="sync.isSyncing"
            :disable="sync.isSyncing"
            @click="syncNow"
          />
        </div>

        <q-btn
          flat
          no-caps
          color="negative"
          icon="logout"
          class="settings-btn settings-btn--signout"
          :label="t('settings.sign_out')"
          @click="confirmSignOut"
        />
      </div>
    </section>

    <!-- About -->
    <section class="surface-card card-section settings-section" aria-labelledby="settings-about">
      <div class="settings-section__head">
        <span class="settings-section__icon" aria-hidden="true">
          <q-icon name="info" size="20px" />
        </span>
        <h4 id="settings-about" class="section-title">{{ t('settings.about_section') }}</h4>
      </div>
      <p class="settings-about">{{ t('settings.about_text') }}</p>
    </section>
  </q-page>
</template>

<style scoped>
.page-head {
  padding: 4px 4px 0;
}

.page-head__title {
  margin: 0;
  font-size: clamp(1.5rem, 5vw, 1.85rem);
  font-weight: 800;
  letter-spacing: -0.02em;
}

.settings-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.settings-section__head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.settings-section__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 13px;
  background: var(--glubly-water-soft);
  color: var(--q-primary);
  flex-shrink: 0;
}

.settings-field {
  width: 100%;
}

.settings-field__unit {
  font-weight: 700;
  opacity: 0.75;
}

.settings-label {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--glubly-text-soft);
}

.settings-btn {
  border-radius: 50px;
  min-height: 44px;
  font-weight: 700;
  align-self: flex-start;
  padding-inline: 18px;
}

.settings-btn--wide {
  align-self: stretch;
}

.settings-btn--signout {
  align-self: flex-start;
}

.settings-hint {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.4;
  color: var(--glubly-text-soft);
}

.theme-options {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.theme-option {
  appearance: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 62px;
  padding: 8px 4px;
  border-radius: 8px;
  border: 1.5px solid var(--glubly-border);
  background: transparent;
  color: var(--glubly-text-soft);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease;
}

.theme-option:focus-visible {
  outline: 2px solid var(--q-primary);
  outline-offset: 2px;
}

.theme-option.is-active {
  background: var(--glubly-water-soft-strong);
  border-color: var(--q-primary);
  color: var(--q-primary);
}

.reminder-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 12px 14px;
  border-radius: 8px;
  background: var(--glubly-surface-muted);
  border: 1px solid var(--glubly-border);
}

.reminder-toggle__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.reminder-toggle__label {
  font-weight: 700;
}

.reminder-toggle__hint {
  font-size: 0.82rem;
  line-height: 1.35;
  color: var(--glubly-text-soft);
}

.reminder-preview {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--glubly-water-soft);
  color: var(--glubly-text);
  font-size: 0.86rem;
  font-weight: 600;
  line-height: 1.35;
}

.reminder-preview .q-icon {
  flex-shrink: 0;
  margin-top: 1px;
  color: var(--q-primary);
}

.reminder-preview--muted {
  background: var(--glubly-surface-muted);
  color: var(--glubly-text-soft);
  font-weight: 500;
}

.reminder-preview--muted .q-icon {
  color: var(--glubly-text-soft);
}

.reminder-note,
.reminder-save-hint {
  margin: 0;
  font-size: 0.78rem;
  line-height: 1.45;
  color: var(--glubly-text-soft);
}

.account-guest {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.account-guest__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 58px;
  height: 58px;
  border-radius: 20px;
  background: var(--glubly-water-soft);
  color: var(--q-primary);
}

.account-guest__title {
  margin: 0;
  font-size: 1.02rem;
  font-weight: 700;
}

.account-guest__desc {
  margin: 0;
  font-size: 0.88rem;
  line-height: 1.45;
  color: var(--glubly-text-soft);
}

.account-signed {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.account-identity {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.account-identity__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: linear-gradient(140deg, #1490e6 0%, #0a74c4 100%);
  color: #ffffff;
  font-size: 1.2rem;
  font-weight: 800;
  flex-shrink: 0;
}

.account-identity__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.account-identity__name {
  font-size: 1rem;
  overflow-wrap: anywhere;
}

.account-identity__email {
  font-size: 0.84rem;
  color: var(--glubly-text-soft);
  overflow-wrap: anywhere;
}

.sync-panel {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 14px;
  border-radius: 16px;
  background: var(--glubly-surface-muted);
  border: 1px solid var(--glubly-border);
}

.sync-panel__row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sync-panel__state {
  font-weight: 700;
  font-size: 0.92rem;
}

.sync-panel__meta {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.35;
  color: var(--glubly-text-soft);
}

.sync-panel__meta--error {
  color: var(--q-negative);
}

.settings-about {
  margin: 0;
  font-size: 0.84rem;
  line-height: 1.5;
  color: var(--glubly-text-soft);
}

@media (prefers-reduced-motion: reduce) {
  .theme-option {
    transition: none;
  }
}
</style>
