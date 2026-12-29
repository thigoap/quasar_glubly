<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  isValidTime,
  REMINDER_INTERVAL_OPTIONS,
  timeToMinutes,
  validateReminderSettings,
} from '@/domain/reminders';
import { t, type MessageKey } from '@/i18n';
import type { ReminderFrequency, ReminderSettings } from '@/types/models';
import { formatIntervalLabel, weekdayFull, weekdayShort } from '@/utils/format';
import { firstReminderErrorMessageKey } from '@/utils/reminderValidation';

const props = defineProps<{
  modelValue: ReminderSettings;
}>();

const emit = defineEmits<{
  (event: 'update:modelValue', value: ReminderSettings): void;
}>();

const newFixedTime = ref('12:00');
const fixedTimeError = ref<MessageKey | null>(null);

function update(patch: Partial<ReminderSettings>): void {
  emit('update:modelValue', { ...props.modelValue, ...patch });
}

const frequencyOptions: { label: string; value: ReminderFrequency }[] = [
  { label: t('reminders.freq_interval'), value: 'interval' },
  { label: t('reminders.freq_fixed'), value: 'fixed_times' },
];

const frequency = computed<ReminderFrequency>({
  get: () => props.modelValue.frequency,
  set: (value) => update({ frequency: value }),
});

const intervalOptions = computed(() => {
  const values = Array.from(
    new Set<number>([...REMINDER_INTERVAL_OPTIONS, props.modelValue.intervalMinutes]),
  ).sort((a, b) => a - b);
  return values.map((minutes) => ({ label: formatIntervalLabel(minutes), value: minutes }));
});

const interval = computed<number>({
  get: () => props.modelValue.intervalMinutes,
  set: (value) => update({ intervalMinutes: value }),
});

const days = computed(() =>
  [0, 1, 2, 3, 4, 5, 6].map((day) => ({
    day,
    short: weekdayShort(day),
    full: weekdayFull(day),
    selected: props.modelValue.days.includes(day),
  })),
);

const errorMessage = computed(() => {
  const key = firstReminderErrorMessageKey(props.modelValue);
  return key ? t(key) : '';
});

const windowError = computed(() => {
  const errors = validateReminderSettings(props.modelValue);
  if (errors.includes('end_before_start')) return t('validation.end_before_start');
  if (errors.includes('invalid_start_time')) return t('validation.invalid_start_time');
  if (errors.includes('invalid_end_time')) return t('validation.invalid_end_time');
  return '';
});

function onTimeInput(field: 'startTime' | 'endTime', value: string | number | null): void {
  update({ [field]: String(value ?? '') });
}

function toggleDay(day: number): void {
  const selected = props.modelValue.days.includes(day);
  const next = selected
    ? props.modelValue.days.filter((item) => item !== day)
    : [...props.modelValue.days, day].sort((a, b) => a - b);
  update({ days: next });
}

function setDays(selectedDays: number[]): void {
  update({ days: selectedDays });
}

function addFixedTime(): void {
  fixedTimeError.value = null;
  const time = newFixedTime.value;
  if (!isValidTime(time)) {
    fixedTimeError.value = 'validation.invalid_fixed_time';
    return;
  }
  const windowValid =
    isValidTime(props.modelValue.startTime) && isValidTime(props.modelValue.endTime);
  if (windowValid) {
    const start = timeToMinutes(props.modelValue.startTime);
    const end = timeToMinutes(props.modelValue.endTime);
    const minutes = timeToMinutes(time);
    if (minutes < start || minutes > end) {
      fixedTimeError.value = 'validation.fixed_time_outside';
      return;
    }
  }
  if (props.modelValue.fixedTimes.includes(time)) return;
  update({ fixedTimes: [...props.modelValue.fixedTimes, time].sort() });
}

function removeFixedTime(time: string): void {
  update({ fixedTimes: props.modelValue.fixedTimes.filter((item) => item !== time) });
}
</script>

<template>
  <div class="schedule">
    <div class="schedule__times">
      <q-input
        :model-value="modelValue.startTime"
        type="time"
        outlined
        class="schedule__time-input"
        :label="t('reminders.start')"
        :error="Boolean(windowError)"
        @update:model-value="onTimeInput('startTime', $event)"
      />
      <q-input
        :model-value="modelValue.endTime"
        type="time"
        outlined
        class="schedule__time-input"
        :label="t('reminders.end')"
        :error="Boolean(windowError)"
        @update:model-value="onTimeInput('endTime', $event)"
      />
    </div>

    <div class="schedule__field">
      <span class="schedule__label">{{ t('reminders.frequency') }}</span>
      <q-btn-toggle
        v-model="frequency"
        :options="frequencyOptions"
        spread
        no-caps
        unelevated
        color="blue-1"
        text-color="primary"
        toggle-color="primary"
        toggle-text-color="white"
        class="schedule__toggle"
      />
    </div>

    <div v-if="modelValue.frequency === 'interval'" class="schedule__field">
      <span class="schedule__label">{{ t('reminders.interval') }}</span>
      <q-select
        v-model="interval"
        :options="intervalOptions"
        emit-value
        map-options
        outlined
        dense
        options-cover
        class="schedule__select"
        :aria-label="t('reminders.interval')"
      >
        <template #prepend>
          <q-icon name="repeat" color="primary" />
        </template>
      </q-select>
    </div>

    <div v-else class="schedule__field">
      <span class="schedule__label">{{ t('reminders.fixed_times') }}</span>
      <div v-if="modelValue.fixedTimes.length" class="schedule__chips">
        <q-chip
          v-for="time in modelValue.fixedTimes"
          :key="time"
          removable
          color="blue-1"
          text-color="primary"
          class="schedule__chip"
          :remove-aria-label="t('reminders.remove_time', { time })"
          @remove="removeFixedTime(time)"
        >
          <q-icon name="schedule" size="16px" class="q-mr-xs" />
          {{ time }}
        </q-chip>
      </div>
      <p v-else class="schedule__hint">{{ t('reminders.no_fixed_times') }}</p>

      <div class="schedule__add-time">
        <q-input
          v-model="newFixedTime"
          type="time"
          outlined
          dense
          class="schedule__add-input"
          :aria-label="t('reminders.add_time')"
          :error="Boolean(fixedTimeError)"
        />
        <q-btn
          unelevated
          no-caps
          color="primary"
          icon="add"
          :label="t('reminders.add_time')"
          class="schedule__add-btn"
          @click="addFixedTime"
        />
      </div>
      <p v-if="fixedTimeError" class="schedule__error">{{ t(fixedTimeError) }}</p>
    </div>

    <div class="schedule__field">
      <span class="schedule__label">{{ t('reminders.days') }}</span>
      <div class="schedule__days" role="group" :aria-label="t('reminders.days')">
        <button
          v-for="day in days"
          :key="day.day"
          type="button"
          class="schedule__day"
          :class="{ 'is-selected': day.selected }"
          :aria-label="day.full"
          :aria-pressed="day.selected"
          :title="day.full"
          @click="toggleDay(day.day)"
        >
          {{ day.short }}
        </button>
      </div>
      <div class="schedule__presets">
        <q-btn
          flat
          dense
          no-caps
          size="sm"
          color="primary"
          :label="t('reminders.days_all')"
          @click="setDays([0, 1, 2, 3, 4, 5, 6])"
        />
        <q-btn
          flat
          dense
          no-caps
          size="sm"
          color="primary"
          :label="t('reminders.days_weekdays')"
          @click="setDays([1, 2, 3, 4, 5])"
        />
        <q-btn
          flat
          dense
          no-caps
          size="sm"
          color="primary"
          :label="t('reminders.days_weekend')"
          @click="setDays([0, 6])"
        />
      </div>
    </div>

    <q-banner v-if="errorMessage" class="schedule__banner" rounded dense role="alert">
      <template #avatar>
        <q-icon name="info" color="warning" />
      </template>
      {{ errorMessage }}
    </q-banner>
  </div>
</template>

<style scoped>
.schedule {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.schedule__times {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.schedule__field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.schedule__label {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--glubly-text-soft);
}

.schedule__toggle {
  border-radius: 50px;
  overflow: hidden;
  width: 100%;
}

.schedule__toggle :deep(.q-btn) {
  min-height: 44px;
  font-weight: 600;
}

.schedule__select {
  width: 100%;
}

.schedule__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 6px;
}

.schedule__chip {
  font-weight: 600;
  font-size: 0.88rem;
}

.schedule__hint {
  margin: 0;
  font-size: 0.85rem;
  color: var(--glubly-text-soft);
}

.schedule__add-time {
  display: flex;
  gap: 8px;
  align-items: flex-start;
}

.schedule__add-input {
  flex: 1;
  min-width: 0;
}

.schedule__add-btn {
  border-radius: 50px;
  min-height: 44px;
  flex-shrink: 0;
}

.schedule__error {
  margin: 0;
  font-size: 0.8rem;
  color: var(--q-negative);
}

.schedule__days {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
}

.schedule__day {
  appearance: none;
  min-height: 44px;
  min-width: 0;
  padding: 4px 0;
  border-radius: 50px;
  border: 1.5px solid var(--glubly-border);
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease;
}

.schedule__day:focus-visible {
  outline: 2px solid var(--q-primary);
  outline-offset: 2px;
}

.schedule__day.is-selected {
  background: var(--q-primary);
  border-color: var(--q-primary);
  color: white;
}

.schedule__presets {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.schedule__banner {
  background: var(--glubly-warning-soft);
  color: var(--glubly-warning);
  font-size: 0.85rem;
}
</style>
