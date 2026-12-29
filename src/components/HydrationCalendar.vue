<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { isValidDayKey, parseDayKey, toLocalDayKey } from '@/domain/hydration';
import { t } from '@/i18n';
import { formatDayKeyLong, formatMlValue, formatMonthYear, weekdayShort } from '@/utils/format';

type DayStatus = 'met' | 'partial' | 'none' | 'future' | 'empty';

interface CalendarCell {
  key: string;
  dayKey: string | null;
  dayNumber: number | null;
  isToday: boolean;
  isFuture: boolean;
  status: DayStatus;
  progressPercent: number;
  ariaLabel: string;
}

const props = defineProps<{
  totals: Record<string, number>;
  goalMl: number;
  todayKey: string;
  selectedKey: string | null;
}>();

const emit = defineEmits<{
  (event: 'update:selectedKey', value: string | null): void;
}>();

const initialDay = isValidDayKey(props.todayKey) ? parseDayKey(props.todayKey) : new Date();
const viewYear = ref(initialDay.getFullYear());
const viewMonth = ref(initialDay.getMonth());

watch(
  () => props.todayKey,
  (key) => {
    if (!isValidDayKey(key)) return;
    const today = parseDayKey(key);
    viewYear.value = today.getFullYear();
    viewMonth.value = today.getMonth();
  },
);

const weekdayHeaders = computed(() => [0, 1, 2, 3, 4, 5, 6].map((day) => weekdayShort(day)));
const monthLabel = computed(() => formatMonthYear(viewYear.value, viewMonth.value));

const canGoNext = computed(() => {
  const today = parseDayKey(props.todayKey);
  if (viewYear.value < today.getFullYear()) return true;
  return viewYear.value === today.getFullYear() && viewMonth.value < today.getMonth();
});

const cells = computed<CalendarCell[]>(() => {
  const year = viewYear.value;
  const month = viewMonth.value;
  const startOffset = new Date(year, month, 1, 12).getDay();
  const daysInMonth = new Date(year, month + 1, 0, 12).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  const result: CalendarCell[] = [];

  for (let index = 0; index < totalCells; index += 1) {
    const dayNumber = index - startOffset + 1;
    if (dayNumber < 1 || dayNumber > daysInMonth) {
      result.push({
        key: `empty-${index}`,
        dayKey: null,
        dayNumber: null,
        isToday: false,
        isFuture: false,
        status: 'empty',
        progressPercent: 0,
        ariaLabel: '',
      });
      continue;
    }

    const dayKey = toLocalDayKey(new Date(year, month, dayNumber, 12));
    const isToday = dayKey === props.todayKey;
    const isFuture = dayKey > props.todayKey;
    const total = props.totals[dayKey] ?? 0;
    const reached = props.goalMl > 0 && total >= props.goalMl;
    const status: DayStatus = isFuture
      ? 'future'
      : reached
        ? 'met'
        : total > 0
          ? 'partial'
          : 'none';
    const statusText = isFuture
      ? t('history.day_future')
      : reached
        ? t('history.day_goal_met')
        : total > 0
          ? t('history.day_goal_missed')
          : t('history.day_no_data');
    const ariaLabel = t('history.calendar_aria', {
      date: formatDayKeyLong(dayKey),
      status: statusText,
      total: formatMlValue(total),
      goal: formatMlValue(props.goalMl),
    });

    result.push({
      key: dayKey,
      dayKey,
      dayNumber,
      isToday,
      isFuture,
      status,
      progressPercent:
        props.goalMl > 0 ? Math.min(100, Math.round((total / props.goalMl) * 100)) : 0,
      ariaLabel,
    });
  }

  return result;
});

function changeMonth(delta: number): void {
  const next = new Date(viewYear.value, viewMonth.value + delta, 1, 12);
  const today = parseDayKey(props.todayKey);
  if (
    next.getFullYear() > today.getFullYear() ||
    (next.getFullYear() === today.getFullYear() && next.getMonth() > today.getMonth())
  ) {
    return;
  }
  viewYear.value = next.getFullYear();
  viewMonth.value = next.getMonth();
}

function goToToday(): void {
  const today = parseDayKey(props.todayKey);
  viewYear.value = today.getFullYear();
  viewMonth.value = today.getMonth();
  emit('update:selectedKey', props.todayKey);
}

function selectDay(cell: CalendarCell): void {
  if (!cell.dayKey || cell.isFuture) return;
  emit('update:selectedKey', cell.dayKey);
}

function statusTextFor(cell: CalendarCell): string {
  if (cell.isFuture) return t('history.day_future');
  if (cell.status === 'met') return t('history.day_goal_met');
  if (cell.status === 'partial') return t('history.day_goal_missed');
  return t('history.day_no_data');
}
</script>

<template>
  <div class="calendar">
    <div class="calendar__header">
      <q-btn
        flat
        round
        class="calendar__nav"
        icon="chevron_left"
        color="primary"
        :aria-label="t('history.prev_month')"
        @click="changeMonth(-1)"
      />
      <div class="calendar__month" aria-live="polite">{{ monthLabel }}</div>
      <q-btn
        flat
        round
        class="calendar__nav"
        icon="chevron_right"
        color="primary"
        :aria-label="t('history.next_month')"
        :disable="!canGoNext"
        @click="changeMonth(1)"
      />
    </div>

    <div class="calendar__weekdays" aria-hidden="true">
      <span v-for="(label, index) in weekdayHeaders" :key="index">{{ label }}</span>
    </div>

    <div class="calendar__grid" role="group" :aria-label="monthLabel">
      <template v-for="cell in cells" :key="cell.key">
        <span v-if="!cell.dayKey" class="calendar__cell calendar__cell--empty" aria-hidden="true">
          <span class="calendar__day">{{ cell.dayNumber }}</span>
        </span>
        <button
          v-else
          type="button"
          class="calendar__cell"
          :class="[
            `is-${cell.status}`,
            {
              'is-today': cell.isToday,
              'is-selected': cell.dayKey === selectedKey,
              'is-future': cell.isFuture,
            },
          ]"
          :disabled="cell.isFuture"
          :aria-label="cell.ariaLabel"
          :title="`${statusTextFor(cell)}`"
          :aria-pressed="cell.dayKey === selectedKey"
          @click="selectDay(cell)"
        >
          <span class="calendar__day">{{ cell.dayNumber }}</span>
          <span class="calendar__marker" aria-hidden="true">
            <q-icon v-if="cell.status === 'met'" name="check" size="13px" />
            <span
              v-else-if="cell.status === 'partial' && cell.progressPercent > 0"
              class="calendar__partial-wrap"
            >
              <span
                class="calendar__partial-bar"
                :style="{ width: `${Math.max(25, cell.progressPercent)}%` }"
              ></span>
            </span>
          </span>
        </button>
      </template>
    </div>

    <div class="calendar__footer">
      <q-btn
        flat
        dense
        no-caps
        size="sm"
        color="primary"
        :label="t('history.go_today')"
        @click="goToToday"
      />
    </div>
  </div>
</template>

<style scoped>
.calendar {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.calendar__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.calendar__nav {
  width: 44px;
  height: 44px;
}

.calendar__month {
  font-weight: 700;
  font-size: 1.02rem;
  text-align: center;
  flex: 1;
}

.calendar__weekdays {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  text-align: center;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--glubly-text-soft);
}

.calendar__grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 4px;
}

.calendar__cell {
  appearance: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 46px;
  aspect-ratio: 1 / 1;
  padding: 4px 2px;
  border-radius: 14px;
  border: 1.5px solid transparent;
  background: transparent;
  color: inherit;
  font: inherit;
  line-height: 1.1;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    transform 0.16s ease;
}

.calendar__cell:not(:disabled):hover {
  background: var(--glubly-water-soft);
}

.calendar__cell:not(:disabled):active {
  transform: scale(0.95);
}

.calendar__cell:focus-visible {
  outline: 2px solid var(--q-primary);
  outline-offset: 1px;
}

.calendar__cell--empty {
  cursor: default;
  pointer-events: none;
}

.calendar__day {
  font-size: 0.88rem;
  font-weight: 600;
}

.calendar__marker {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 16px;
}

.calendar__cell.is-met .calendar__marker {
  border-radius: 999px;
  background: var(--glubly-success-soft);
  color: var(--glubly-success);
}

.calendar__partial-wrap {
  display: inline-flex;
  width: 22px;
  height: 4px;
  border-radius: 999px;
  background: var(--glubly-water-soft);
  overflow: hidden;
}

.calendar__partial-bar {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--q-primary);
}

.calendar__cell.is-today {
  border-color: var(--q-primary);
}

.calendar__cell.is-future {
  opacity: 0.38;
  cursor: default;
}

.calendar__cell.is-selected {
  background: var(--q-primary);
  border-color: var(--q-primary);
  color: white;
}

.calendar__cell.is-selected .calendar__marker {
  background: rgba(255, 255, 255, 0.24);
  color: white;
}

.calendar__cell.is-selected .calendar__partial-wrap {
  background: rgba(255, 255, 255, 0.3);
}

.calendar__cell.is-selected .calendar__partial-bar {
  background: white;
}

.calendar__footer {
  display: flex;
  justify-content: flex-end;
}

@media (prefers-reduced-motion: reduce) {
  .calendar__cell {
    transition: none;
  }
}
</style>
