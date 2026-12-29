<script setup lang="ts">
import { useQuasar } from 'quasar';
import { computed, onMounted } from 'vue';
import QuickAddButtons from '@/components/QuickAddButtons.vue';
import UndoSnackbar from '@/components/UndoSnackbar.vue';
import WaterEntryDialog from '@/components/WaterEntryDialog.vue';
import WaterEntryList from '@/components/WaterEntryList.vue';
import WaterProgress from '@/components/WaterProgress.vue';
import { useEntryActions } from '@/composables/useEntryActions';
import { t } from '@/i18n';
import { useAuthStore } from '@/stores/auth';
import { useHydrationStore } from '@/stores/hydration';
import { usePreferencesStore } from '@/stores/preferences';
import { useSyncStore } from '@/stores/sync';
import { formatMlValue } from '@/utils/format';

const $q = useQuasar();
const hydration = useHydrationStore();
const preferences = usePreferencesStore();
const auth = useAuthStore();
const sync = useSyncStore();

const {
  dialogOpen,
  editingEntry,
  snackbar,
  quickAdd,
  openCustomAdd,
  openEdit,
  submitEntry,
  deleteEntry,
  undoDelete,
} = useEntryActions();

const greeting = computed(() =>
  preferences.displayName
    ? t('home.greeting_named', { name: preferences.displayName })
    : t('home.greeting'),
);

const streakLabel = computed(() =>
  hydration.streak === 1
    ? t('home.streak_days_one', { count: 1 })
    : t('home.streak_days_other', { count: hydration.streak }),
);

const entriesCountLabel = computed(() =>
  t('home.entries_count', { count: hydration.todayEntries.length }),
);

const showAuthExpired = computed(() => auth.configured && sync.requiresReauth);

async function signInAgain(): Promise<void> {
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

onMounted(() => {
  hydration.refreshTodayKey();
});
</script>

<template>
  <q-page class="page-shell home-page">
    <q-banner v-if="showAuthExpired" class="auth-banner surface-card" rounded role="alert">
      <div class="auth-banner__body">
        <q-icon name="lock_clock" color="warning" size="24px" />
        <span class="auth-banner__text">{{ t('home.auth_expired') }}</span>
        <q-btn
          unelevated
          no-caps
          color="primary"
          class="auth-banner__btn"
          :label="t('home.sign_in_again')"
          @click="signInAgain"
        />
      </div>
    </q-banner>

    <header class="hero">
      <h1 class="hero__title">{{ greeting }}</h1>
      <p class="hero__subtitle">{{ t('home.subtitle') }}</p>
    </header>

    <section
      class="surface-card card-section progress-card"
      aria-labelledby="home-progress-heading"
    >
      <p id="home-progress-heading" class="sr-only">{{ t('home.progress_label') }}</p>

      <WaterProgress :total-ml="hydration.todayTotal" :goal-ml="hydration.dailyGoalMl" />

      <div v-if="hydration.goalReached" class="goal-banner" role="status">
        <q-icon name="celebration" size="22px" />
        <div class="goal-banner__text">
          <strong>{{ t('home.goal_reached') }}</strong>
          <span>{{ t('home.goal_reached_hint') }}</span>
        </div>
      </div>

      <dl class="stats">
        <div class="stats__item">
          <dt class="stats__label">{{ t('home.goal_card') }}</dt>
          <dd class="stats__value">
            <span class="stats__number">{{ formatMlValue(hydration.dailyGoalMl) }}</span>
            <small class="stats__unit">ml</small>
          </dd>
        </div>
        <div class="stats__item">
          <dt class="stats__label">{{ t('home.remaining_card') }}</dt>
          <dd class="stats__value">
            <span class="stats__number">{{ formatMlValue(hydration.remainingMl) }}</span>
            <small class="stats__unit">ml</small>
          </dd>
        </div>
        <div class="stats__item">
          <dt class="stats__label">{{ t('home.streak_card') }}</dt>
          <dd class="stats__value">
            <span class="stats__number stats__number--streak">
              <q-icon v-if="hydration.streak > 0" name="local_fire_department" size="20px" />
              {{ streakLabel }}
            </span>
            <small class="stats__hint">
              {{ hydration.streak > 0 ? t('home.streak_hint') : t('home.streak_hint_none') }}
            </small>
          </dd>
        </div>
      </dl>
    </section>

    <section class="surface-card card-section add-card" aria-labelledby="home-add-heading">
      <div class="card-head">
        <p id="home-add-heading" class="section-title">{{ t('home.quick_add_title') }}</p>
      </div>

      <QuickAddButtons @add="quickAdd" />

      <q-btn
        outline
        no-caps
        color="primary"
        class="add-card__custom-btn"
        :label="t('home.custom_add')"
        @click="openCustomAdd"
      />
    </section>

    <section class="surface-card card-section entries-card" aria-labelledby="home-entries-heading">
      <div class="card-head">
        <div>
          <p id="home-entries-heading" class="section-title">{{ t('home.entries_title') }}</p>
          <p class="section-subtitle">{{ entriesCountLabel }}</p>
        </div>
      </div>

      <WaterEntryList
        v-if="hydration.todayEntries.length > 0"
        :entries="hydration.todayEntries"
        @edit="openEdit"
        @delete="deleteEntry"
      />

      <div v-else class="empty-state">
        <span class="empty-state__icon" aria-hidden="true">
          <q-icon name="water_drop" size="30px" />
        </span>
        <p class="empty-state__title">{{ t('home.empty_title') }}</p>
        <p class="empty-state__text">{{ t('home.empty_subtitle') }}</p>
      </div>
    </section>

    <WaterEntryDialog
      v-model="dialogOpen"
      :mode="editingEntry ? 'edit' : 'add'"
      :entry="editingEntry"
      @submit="submitEntry"
    />

    <UndoSnackbar
      v-model="snackbar.show"
      :message="snackbar.message"
      :can-undo="Boolean(snackbar.undoEntryId)"
      @undo="undoDelete"
    />
  </q-page>
</template>

<style scoped>
.auth-banner {
  background: var(--glubly-warning-soft);
  color: var(--glubly-text);
  border-color: transparent;
  padding: 12px 14px;
}

.auth-banner__body {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.auth-banner__text {
  flex: 1;
  min-width: 180px;
  font-size: 0.88rem;
  line-height: 1.35;
}

.auth-banner__btn {
  border-radius: 12px;
}

.hero {
  padding: 4px 4px 0;
}

.hero__title {
  margin: 0;
  font-size: clamp(1.55rem, 5vw, 1.95rem);
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.15;
}

.hero__subtitle {
  margin: 4px 0 0;
  font-size: 0.95rem;
  color: var(--glubly-text-soft);
}

.progress-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.goal-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 8px;
  background: var(--glubly-success-soft);
  color: var(--glubly-success);
}

.goal-banner__text {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
  font-size: 0.88rem;
}

.stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
}

.stats__item {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  padding: 8px;
  border-radius: 8px;
  background: var(--glubly-surface-muted);
  border: 1px solid var(--glubly-border);
  text-align: center;
  min-width: 0;
}

.stats__label {
  font-size: 0.74rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  color: var(--glubly-text-soft);
}

.stats__value {
  margin: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.stats__number {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 1.02rem;
  font-weight: 800;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.stats__number--streak {
  color: var(--glubly-warning);
}

.stats__unit {
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--glubly-text-soft);
}

.stats__hint {
  font-size: 0.68rem;
  line-height: 1.2;
  color: var(--glubly-text-soft);
}

.card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.add-card {
  display: flex;
  flex-direction: column;
}

.add-card__custom-btn {
  min-width: 100%;
  margin-top: 12px;
  border-radius: 50px;
  min-height: 46px;
  align-self: flex-start;
}

.entries-card {
  display: flex;
  flex-direction: column;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 6px;
  padding: 10px 8px 6px;
}

.empty-state__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 60px;
  height: 60px;
  border-radius: 22px;
  background: var(--glubly-water-soft);
  color: var(--q-primary);
  margin-bottom: 4px;
}

.empty-state__title {
  margin: 0;
  font-weight: 700;
}

.empty-state__text {
  margin: 0;
  max-width: 340px;
  font-size: 0.88rem;
  line-height: 1.4;
  color: var(--glubly-text-soft);
}
</style>
