<script setup lang="ts">
import { computed } from 'vue';
import { getWeekday } from '@/domain/hydration';
import { t } from '@/i18n';
import { formatMl, formatMlValue, weekdayShort } from '@/utils/format';

const props = defineProps<{
  dayTotals: Record<string, number>;
  goalMl: number;
  todayKey: string;
  weekKeys: string[];
}>();

interface WeekBar {
  key: string;
  total: number;
  heightPercent: number;
  met: boolean;
  isToday: boolean;
  weekdayLabel: string;
  title: string;
}

const bars = computed<WeekBar[]>(() =>
  props.weekKeys.map((key) => {
    const total = props.dayTotals[key] ?? 0;
    const met = props.goalMl > 0 && total >= props.goalMl;
    const heightPercent =
      props.goalMl > 0 ? Math.min(100, Math.round((total / props.goalMl) * 100)) : 0;
    const weekdayLabel = weekdayShort(getWeekday(key));
    return {
      key,
      total,
      heightPercent,
      met,
      isToday: key === props.todayKey,
      weekdayLabel,
      title: `${weekdayLabel}: ${formatMl(total)}`,
    };
  }),
);

const weekTotal = computed(() => bars.value.reduce((sum, bar) => sum + bar.total, 0));
const daysMet = computed(() => bars.value.filter((bar) => bar.met).length);
const average = computed(() => Math.round(weekTotal.value / 7));
const summaryAria = computed(
  () =>
    `${t('history.week_title')}: ${t('history.week_total', { total: formatMlValue(weekTotal.value) })}, ${t('history.week_goal_days', { met: daysMet.value })}`,
);
</script>

<template>
  <div class="weekly" role="group" :aria-label="summaryAria">
    <div class="weekly__summary">
      <p class="weekly__total">
        {{ t('history.week_total', { total: formatMlValue(weekTotal) }) }}
      </p>
      <p class="weekly__goal-days">{{ t('history.week_goal_days', { met: daysMet }) }}</p>
      <p class="weekly__average">
        {{ t('history.week_average', { average: formatMlValue(average) }) }}
      </p>
    </div>

    <div class="weekly__bars" aria-hidden="true">
      <div
        v-for="bar in bars"
        :key="bar.key"
        class="weekly__bar-col"
        :class="{ 'is-today': bar.isToday, 'is-met': bar.met }"
        :title="bar.title"
      >
        <div class="weekly__bar-track">
          <div class="weekly__bar-fill" :style="{ height: `${bar.heightPercent}%` }"></div>
        </div>
        <span class="weekly__bar-label">{{ bar.weekdayLabel }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.weekly {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.weekly__summary {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.weekly__total {
  margin: 0;
  font-size: 1.00rem;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.weekly__goal-days {
  margin: 0;
  font-size: 0.9rem;
  color: var(--glubly-text-soft);
}

.weekly__average {
  margin: 0;
  font-size: 0.82rem;
  color: var(--glubly-text-soft);
}

.weekly__bars {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 8px;
  align-items: end;
}

.weekly__bar-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.weekly__bar-track {
  width: 100%;
  max-width: 26px;
  height: 68px;
  border-radius: 999px;
  background: var(--glubly-water-soft);
  display: flex;
  align-items: flex-end;
  overflow: hidden;
}

.weekly__bar-fill {
  width: 100%;
  min-height: 4px;
  border-radius: 999px;
  background: linear-gradient(180deg, #38bdf8 0%, #0a74c4 100%);
  transition: height 0.5s ease;
}

.weekly__bar-col.is-met .weekly__bar-fill {
  background: linear-gradient(180deg, #34d399 0%, #0f766e 100%);
}

.weekly__bar-col.is-today .weekly__bar-track {
  outline: 2px solid var(--q-primary);
  outline-offset: 2px;
}

.weekly__bar-label {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--glubly-text-soft);
}

.weekly__bar-col.is-today .weekly__bar-label {
  color: var(--q-primary);
  font-weight: 700;
}

@media (prefers-reduced-motion: reduce) {
  .weekly__bar-fill {
    transition: none;
  }
}
</style>
