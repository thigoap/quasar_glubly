<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import HydrationCalendar from '@/components/HydrationCalendar.vue';
import UndoSnackbar from '@/components/UndoSnackbar.vue';
import WaterEntryDialog from '@/components/WaterEntryDialog.vue';
import WaterEntryList from '@/components/WaterEntryList.vue';
import WeeklyProgress from '@/components/WeeklyProgress.vue';
import { useEntryActions } from '@/composables/useEntryActions';
import {
  getEntriesForDay,
  getRemainingMl,
  getWeekDayKeys,
  isGoalReached,
  parseDayKey,
  sumEntries,
} from '@/domain/hydration';
import { t } from '@/i18n';
import { useHydrationStore } from '@/stores/hydration';
import { usePreferencesStore } from '@/stores/preferences';
import { formatDateLong, formatMlValue } from '@/utils/format';

const hydration = useHydrationStore();
const preferences = usePreferencesStore();

const { dialogOpen, editingEntry, snackbar, openEdit, submitEntry, deleteEntry, undoDelete } =
  useEntryActions();

const selectedKey = ref<string | null>(hydration.todayKey);

watch(
  () => hydration.todayKey,
  (key) => {
    selectedKey.value = key;
  },
);

onMounted(() => {
  hydration.refreshTodayKey();
});

const weekKeys = computed(() => getWeekDayKeys(hydration.todayKey));
const selectedDayKey = computed(() => selectedKey.value ?? hydration.todayKey);
const selectedDateLabel = computed(() => formatDateLong(parseDayKey(selectedDayKey.value)));
const selectedEntries = computed(() => getEntriesForDay(hydration.entries, selectedDayKey.value));
const selectedTotal = computed(() => sumEntries(selectedEntries.value));
const selectedRemaining = computed(() =>
  getRemainingMl(selectedTotal.value, preferences.dailyGoalMl),
);
const selectedGoalReached = computed(() =>
  isGoalReached(selectedTotal.value, preferences.dailyGoalMl),
);
</script>

<template>
  <q-page class="page-shell history-page">
    <!-- <header class="page-head">
      <h3 class="page-head__title">{{ t('history.title') }}</h3>
    </header> -->

    <section v-if="!hydration.hasAnyHistory" class="surface-card card-section history-empty">
      <span class="history-empty__icon" aria-hidden="true">
        <q-icon name="calendar_month" size="32px" />
      </span>
      <h2 class="history-empty__title">{{ t('history.empty_title') }}</h2>
      <p class="history-empty__text">{{ t('history.empty_subtitle') }}</p>
    </section>

    <template v-else>
      <section class="surface-card card-section weekly-card" aria-labelledby="history-week-heading">
        <p id="history-week-heading" class="section-title weekly-card__title">
          {{ t('history.week_title') }}
        </p>
        <WeeklyProgress
          :day-totals="hydration.dailyTotals"
          :goal-ml="preferences.dailyGoalMl"
          :today-key="hydration.todayKey"
          :week-keys="weekKeys"
        />
      </section>

      <section
        class="surface-card card-section calendar-card"
        aria-labelledby="history-calendar-heading"
      >
        <p id="history-calendar-heading" class="section-title calendar-card__title">
          {{ t('history.calendar_title') }}
        </p>
        <HydrationCalendar
          v-model:selected-key="selectedKey"
          :totals="hydration.dailyTotals"
          :goal-ml="preferences.dailyGoalMl"
          :today-key="hydration.todayKey"
        />
      </section>

      <section class="surface-card card-section day-card" aria-labelledby="history-day-heading">
        <div class="day-card__head">
          <div>
            <p id="history-day-heading" class="day-card__title">{{ selectedDateLabel }}</p>
            <p class="day-card__total">
              {{
                t('history.selected_total', {
                  total: formatMlValue(selectedTotal),
                  goal: formatMlValue(preferences.dailyGoalMl),
                })
              }}
            </p>
          </div>
          <span
            v-if="selectedGoalReached"
            class="day-card__badge day-card__badge--met"
            role="status"
          >
            <q-icon name="check_circle" size="16px" />
            {{ t('history.selected_goal_met') }}
          </span>
          <span v-else-if="selectedTotal > 0" class="day-card__badge day-card__badge--missed">
            {{ t('history.selected_remaining', { amount: formatMlValue(selectedRemaining) }) }}
          </span>
        </div>

        <WaterEntryList
          v-if="selectedEntries.length > 0"
          :entries="selectedEntries"
          @edit="openEdit"
          @delete="deleteEntry"
        />
        <p v-else class="day-card__empty">{{ t('history.selected_empty') }}</p>
      </section>
    </template>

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
.page-head {
  padding: 4px 4px 0;
}

.page-head__title {
  margin: 0;
  font-size: clamp(1.5rem, 5vw, 1.85rem);
  font-weight: 800;
  letter-spacing: -0.02em;
}

.history-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 8px;
  padding-block: 30px;
}

.history-empty__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 68px;
  height: 68px;
  border-radius: 24px;
  background: var(--glubly-water-soft);
  color: var(--q-primary);
  margin-bottom: 4px;
}

.history-empty__title {
  margin: 0;
  font-size: 1.1rem;
  font-weight: 700;
}

.history-empty__text {
  margin: 0;
  max-width: 360px;
  font-size: 0.9rem;
  line-height: 1.45;
  color: var(--glubly-text-soft);
}

.weekly-card__title,
.calendar-card__title {
  margin-bottom: 12px;
}

.day-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.day-card__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
}

.day-card__title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
}

.day-card__total {
  margin: 2px 0 0;
  font-size: 0.88rem;
  color: var(--glubly-text-soft);
}

.day-card__badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 0px;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 700;
}

.day-card__badge--met {
  /*background: var(--glubly-success-soft);*/
  color: var(--glubly-success);
}

.day-card__badge--missed {
  /*background: var(--glubly-water-soft);*/
  color: var(--q-primary);
}

.day-card__empty {
  margin: 0;
  padding: 14px;
  border-radius: 14px;
  background: var(--glubly-surface-muted);
  font-size: 0.88rem;
  color: var(--glubly-text-soft);
  text-align: center;
}
</style>
