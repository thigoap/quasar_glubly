<script setup lang="ts">
import { useQuasar } from 'quasar';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import ScheduleFields from '@/components/ScheduleFields.vue';
import WaterDropLogo from '@/components/WaterDropLogo.vue';
import { useReminderPermission } from '@/composables/useReminderPermission';
import { DEFAULT_DAILY_GOAL_ML } from '@/domain/hydration';
import { t } from '@/i18n';
import { usePreferencesStore } from '@/stores/preferences';
import type { ReminderSettings } from '@/types/models';
import { formatMlValue } from '@/utils/format';
import { isReminderSettingsValid } from '@/utils/reminderValidation';
import { parseMlInput, validateDisplayName, validateGoalMl } from '@/utils/validation';

type Step = 1 | 2 | 3;

const $q = useQuasar();
const router = useRouter();
const preferences = usePreferencesStore();
const { ensurePermission } = useReminderPermission();

const GOAL_PRESETS = [1500, 2000, 2500, 3000];
const TOTAL_STEPS = 3;

const step = ref<Step>(1);
const nameInput = ref(preferences.displayName);
const goalInput = ref(String(preferences.dailyGoalMl));
const goalError = ref(false);
const remindersEnabled = ref(false);
const reminderDraft = ref<ReminderSettings>({
  ...preferences.reminders,
  enabled: false,
  fixedTimes: [...preferences.reminders.fixedTimes],
  days: [...preferences.reminders.days],
});
const finishing = ref(false);

const parsedGoal = computed(() => parseMlInput(goalInput.value));
const goalIsValid = computed(() => validateGoalMl(parsedGoal.value).valid);

const enabledToggle = computed<boolean>({
  get: () => remindersEnabled.value,
  set: (value) => {
    remindersEnabled.value = value;
    reminderDraft.value = { ...reminderDraft.value, enabled: value };
  },
});

const scheduleValid = computed(() =>
  isReminderSettingsValid({ ...reminderDraft.value, enabled: true }),
);

const nameValid = computed(() => validateDisplayName(nameInput.value).valid);

function onGoalInput(value: string | number | null): void {
  goalInput.value = String(value ?? '')
    .replace(/\D/g, '')
    .slice(0, 5);
  goalError.value = false;
}

function applyPreset(preset: number): void {
  goalInput.value = String(preset);
  goalError.value = false;
}

function goToProfile(): void {
  step.value = 2;
}

function goBack(): void {
  if (step.value === 2) step.value = 1;
  else if (step.value === 3) step.value = 2;
}

function goToReminders(): void {
  if (!goalIsValid.value) {
    goalError.value = true;
    return;
  }
  reminderDraft.value = { ...reminderDraft.value, enabled: remindersEnabled.value };
  step.value = 3;
}

async function complete(withReminders: boolean): Promise<void> {
  if (finishing.value) return;

  if (withReminders && remindersEnabled.value && !scheduleValid.value) {
    // ScheduleFields already shows the validation message.
    return;
  }

  finishing.value = true;
  try {
    const parsed = parsedGoal.value;
    const dailyGoalMl = goalIsValid.value && parsed !== null ? parsed : DEFAULT_DAILY_GOAL_ML;
    const displayName = nameValid.value ? nameInput.value.trim() : '';

    let reminders: ReminderSettings = {
      ...reminderDraft.value,
      enabled: false,
      fixedTimes: [...reminderDraft.value.fixedTimes].sort(),
      days: [...reminderDraft.value.days].sort((a, b) => a - b),
    };

    if (withReminders && remindersEnabled.value) {
      const granted = await ensurePermission();
      reminders = { ...reminders, enabled: granted };
      if (!granted) {
        $q.notify({
          type: 'info',
          message: t('notifications.permission_later'),
          caption: t('reminders.web_note'),
          multiLine: true,
          timeout: 5000,
        });
      }
    }

    await preferences.completeOnboarding({ displayName, dailyGoalMl, reminders });
    await router.replace({ name: 'home' });
  } finally {
    finishing.value = false;
  }
}
</script>

<template>
  <q-page class="onboarding-page">
    <div class="onboarding-shell">
      <header class="onboarding-brand">
        <WaterDropLogo :size="46" />
        <div class="onboarding-brand__text">
          <span class="onboarding-brand__name">{{ t('app.name') }}</span>
          <span class="onboarding-brand__tagline">{{ t('app.tagline') }}</span>
        </div>
      </header>

      <div class="onboarding-progress">
        <div class="onboarding-progress__steps" aria-hidden="true">
          <span
            v-for="index in TOTAL_STEPS"
            :key="index"
            class="onboarding-progress__dot"
            :class="{
              'is-active': index === step,
              'is-done': index < step,
            }"
          />
        </div>
        <span class="onboarding-progress__label">
          {{ t('onboarding.step_of', { current: step, total: TOTAL_STEPS }) }}
        </span>
      </div>

      <section class="surface-card onboarding-card">
        <div v-if="step === 1" class="onboarding-step">
          <span class="onboarding-step__icon" aria-hidden="true">
            <q-icon name="waving_hand" size="30px" />
          </span>
          <h1 class="onboarding-step__title">{{ t('onboarding.welcome.title') }}</h1>
          <p class="onboarding-step__subtitle">{{ t('onboarding.welcome.subtitle') }}</p>

          <ul class="onboarding-bullets">
            <li class="onboarding-bullets__item">
              <span class="onboarding-bullets__icon" aria-hidden="true">
                <q-icon name="touch_app" size="20px" />
              </span>
              <span>{{ t('onboarding.welcome.bullet_quick') }}</span>
            </li>
            <li class="onboarding-bullets__item">
              <span class="onboarding-bullets__icon" aria-hidden="true">
                <q-icon name="cloud_off" size="20px" />
              </span>
              <span>{{ t('onboarding.welcome.bullet_offline') }}</span>
            </li>
            <li class="onboarding-bullets__item">
              <span class="onboarding-bullets__icon" aria-hidden="true">
                <q-icon name="person_outline" size="20px" />
              </span>
              <span>{{ t('onboarding.welcome.bullet_guest') }}</span>
            </li>
          </ul>

          <q-btn
            unelevated
            no-caps
            color="primary"
            size="lg"
            class="onboarding-cta"
            :label="t('onboarding.welcome.cta')"
            icon-right="arrow_forward"
            @click="goToProfile"
          />
        </div>

        <div v-else-if="step === 2" class="onboarding-step">
          <div class="onboarding-step__top">
            <span class="onboarding-step__icon" aria-hidden="true">
              <q-icon name="person" size="30px" />
            </span>
            <q-btn
              flat
              no-caps
              dense
              color="primary"
              class="onboarding-skip"
              :label="t('common.skip')"
              :disable="finishing"
              @click="complete(false)"
            />
          </div>

          <h1 class="onboarding-step__title">{{ t('onboarding.profile.title') }}</h1>
          <p class="onboarding-step__subtitle">{{ t('onboarding.profile.subtitle') }}</p>

          <div class="onboarding-fields">
            <q-input
              v-model="nameInput"
              outlined
              class="onboarding-field"
              :label="t('onboarding.name.label')"
              :placeholder="t('onboarding.name.placeholder')"
              maxlength="60"
              autocomplete="given-name"
            >
              <template #prepend>
                <q-icon name="badge" color="primary" />
              </template>
            </q-input>

            <div class="onboarding-goal">
              <q-input
                :model-value="goalInput"
                type="text"
                inputmode="numeric"
                outlined
                class="onboarding-field"
                :label="t('onboarding.goal.label')"
                :error="goalError"
                :error-message="t('validation.goal_range')"
                :hint="t('onboarding.goal.helper')"
                @update:model-value="onGoalInput"
              >
                <template #prepend>
                  <q-icon name="water_drop" color="primary" />
                </template>
                <template #append>
                  <span class="onboarding-goal__unit">ml</span>
                </template>
              </q-input>

              <div class="onboarding-presets" role="group" :aria-label="t('onboarding.goal.label')">
                <button
                  v-for="preset in GOAL_PRESETS"
                  :key="preset"
                  type="button"
                  class="onboarding-preset"
                  :class="{ 'is-active': parsedGoal === preset }"
                  :aria-pressed="parsedGoal === preset"
                  @click="applyPreset(preset)"
                >
                  {{ formatMlValue(preset) }} ml
                </button>
              </div>
            </div>
          </div>

          <div class="onboarding-actions">
            <q-btn
              flat
              no-caps
              color="primary"
              class="onboarding-actions__btn"
              :label="t('common.back')"
              @click="goBack"
            />
            <q-btn
              unelevated
              no-caps
              color="primary"
              class="onboarding-actions__btn onboarding-actions__btn--primary"
              :label="t('common.next')"
              icon-right="arrow_forward"
              @click="goToReminders"
            />
          </div>
        </div>

        <div v-else class="onboarding-step">
          <span class="onboarding-step__icon" aria-hidden="true">
            <q-icon name="notifications_active" size="30px" />
          </span>
          <h1 class="onboarding-step__title">{{ t('onboarding.reminders.title') }}</h1>
          <p class="onboarding-step__subtitle">{{ t('onboarding.reminders.subtitle') }}</p>

          <div class="onboarding-toggle-row">
            <div class="onboarding-toggle-row__text">
              <span class="onboarding-toggle-row__label">{{ t('reminders.enable') }}</span>
              <span class="onboarding-toggle-row__hint">{{ t('reminders.enable_hint') }}</span>
            </div>
            <q-toggle
              v-model="enabledToggle"
              color="primary"
              size="lg"
              :aria-label="t('reminders.enable')"
            />
          </div>

          <ScheduleFields v-if="remindersEnabled" v-model="reminderDraft" />

          <div class="onboarding-note">
            <q-icon name="info" size="18px" color="primary" />
            <span>{{ t('notifications.permission_message') }}</span>
          </div>

          <div class="onboarding-actions">
            <q-btn
              flat
              no-caps
              color="primary"
              class="onboarding-actions__btn"
              :label="t('onboarding.reminders.later')"
              :disable="finishing"
              @click="complete(false)"
            />
            <q-btn
              unelevated
              no-caps
              color="primary"
              class="onboarding-actions__btn onboarding-actions__btn--primary"
              :label="t('onboarding.reminders.cta')"
              :loading="finishing"
              :disable="remindersEnabled && !scheduleValid"
              @click="complete(true)"
            />
          </div>
        </div>
      </section>

      <p class="onboarding-footnote">{{ t('settings.about_text') }}</p>
    </div>
  </q-page>
</template>

<style scoped>
.onboarding-page {
  min-height: 100dvh;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 28px 16px calc(28px + env(safe-area-inset-bottom, 0px));
}

.onboarding-shell {
  width: 100%;
  max-width: 560px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.onboarding-brand {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.onboarding-brand__text {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
}

.onboarding-brand__name {
  font-size: 1.6rem;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.onboarding-brand__tagline {
  font-size: 0.82rem;
  color: var(--glubly-text-soft);
}

.onboarding-progress {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 6px;
}

.onboarding-progress__steps {
  display: flex;
  gap: 6px;
  flex: 1;
}

.onboarding-progress__dot {
  height: 6px;
  flex: 1;
  border-radius: 999px;
  background: var(--glubly-border);
  transition: background-color 0.2s ease;
}

.onboarding-progress__dot.is-active,
.onboarding-progress__dot.is-done {
  background: var(--q-primary);
}

.onboarding-progress__label {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--glubly-text-soft);
  white-space: nowrap;
}

.onboarding-card {
  padding: 22px 18px 20px;
}

@media (min-width: 600px) {
  .onboarding-card {
    padding: 28px 28px 24px;
  }
}

.onboarding-step {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.onboarding-step__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  min-height: 44px;
}

.onboarding-step__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 58px;
  height: 58px;
  border-radius: 20px;
  background: var(--glubly-water-soft);
  color: var(--q-primary);
}

.onboarding-skip {
  min-height: 40px;
}

.onboarding-step__title {
  margin: 4px 0 0;
  font-size: clamp(1.35rem, 4.6vw, 1.65rem);
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.2;
}

.onboarding-step__subtitle {
  margin: 0;
  font-size: 0.95rem;
  line-height: 1.5;
  color: var(--glubly-text-soft);
}

.onboarding-bullets {
  list-style: none;
  margin: 8px 0 6px;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.onboarding-bullets__item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 16px;
  background: var(--glubly-surface-muted);
  border: 1px solid var(--glubly-border);
  font-size: 0.92rem;
  font-weight: 500;
}

.onboarding-bullets__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 12px;
  background: var(--glubly-water-soft);
  color: var(--q-primary);
  flex-shrink: 0;
}

.onboarding-cta {
  margin-top: 8px;
  min-height: 52px;
  border-radius: 16px;
  font-weight: 700;
  width: 100%;
}

.onboarding-fields {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 4px;
}

.onboarding-field {
  width: 100%;
}

.onboarding-goal {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.onboarding-goal__unit {
  font-weight: 700;
  opacity: 0.75;
}

.onboarding-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.onboarding-preset {
  appearance: none;
  min-height: 40px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1.5px solid var(--glubly-border);
  background: transparent;
  color: var(--glubly-text-soft);
  font: inherit;
  font-size: 0.86rem;
  font-weight: 700;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease;
}

.onboarding-preset:focus-visible {
  outline: 2px solid var(--q-primary);
  outline-offset: 2px;
}

.onboarding-preset.is-active {
  background: var(--glubly-water-soft-strong);
  border-color: var(--q-primary);
  color: var(--q-primary);
}

.onboarding-actions {
  display: flex;
  gap: 10px;
  margin-top: 8px;
}

.onboarding-actions__btn {
  flex: 1;
  min-height: 50px;
  border-radius: 14px;
  font-weight: 700;
}

.onboarding-actions__btn--primary {
  flex: 1.4;
}

.onboarding-toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 12px 14px;
  border-radius: 16px;
  background: var(--glubly-surface-muted);
  border: 1px solid var(--glubly-border);
  margin-top: 4px;
}

.onboarding-toggle-row__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.onboarding-toggle-row__label {
  font-weight: 700;
}

.onboarding-toggle-row__hint {
  font-size: 0.82rem;
  line-height: 1.35;
  color: var(--glubly-text-soft);
}

.onboarding-note {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 14px;
  background: var(--glubly-water-soft);
  font-size: 0.82rem;
  line-height: 1.4;
  color: var(--glubly-text-soft);
}

.onboarding-note .q-icon {
  flex-shrink: 0;
  margin-top: 1px;
}

.onboarding-footnote {
  margin: 2px 8px 0;
  text-align: center;
  font-size: 0.74rem;
  line-height: 1.4;
  color: var(--glubly-text-soft);
}

@media (prefers-reduced-motion: reduce) {
  .onboarding-progress__dot,
  .onboarding-preset {
    transition: none;
  }
}
</style>
