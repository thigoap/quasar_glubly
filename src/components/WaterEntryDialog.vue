<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { t } from '@/i18n';
import type { WaterEntry } from '@/types/models';
import { formatTime } from '@/utils/format';
import {
  combineDateWithTime,
  parseMlInput,
  validateEntryMl,
  validateTimeString,
} from '@/utils/validation';

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    mode?: 'add' | 'edit';
    entry?: WaterEntry | null;
  }>(),
  { mode: 'add', entry: null },
);

const emit = defineEmits<{
  (event: 'update:modelValue', value: boolean): void;
  (event: 'submit', payload: { amountMl: number; consumedAt: Date }): void;
}>();

const amountInput = ref('');
const timeInput = ref(formatTime(new Date()));
const submitted = ref(false);

function fillFromProps(): void {
  submitted.value = false;
  if (props.mode === 'edit' && props.entry) {
    amountInput.value = String(props.entry.amountMl);
    timeInput.value = formatTime(props.entry.consumedAt);
  } else {
    amountInput.value = '';
    timeInput.value = formatTime(new Date());
  }
}

watch(
  () => props.modelValue,
  (isOpen) => {
    if (isOpen) fillFromProps();
  },
  { immediate: true },
);

watch(
  () => props.entry,
  () => {
    if (props.modelValue) fillFromProps();
  },
);

const parsedAmount = computed(() => parseMlInput(amountInput.value));
const amountValidation = computed(() => validateEntryMl(parsedAmount.value));
const timeValidation = computed(() => validateTimeString(timeInput.value));
const showAmountError = computed(() => submitted.value && !amountValidation.value.valid);
const showTimeError = computed(() => submitted.value && !timeValidation.value.valid);

function onAmountInput(value: string | number | null): void {
  amountInput.value = String(value ?? '')
    .replace(/[^\d]/g, '')
    .slice(0, 5);
}

function baseDate(): Date {
  if (props.mode === 'edit' && props.entry) return new Date(props.entry.consumedAt);
  return new Date();
}

function close(): void {
  emit('update:modelValue', false);
}

function submit(): void {
  submitted.value = true;
  const amount = parsedAmount.value;
  const consumedAt = combineDateWithTime(baseDate(), timeInput.value);
  if (!validateEntryMl(amount).valid || !consumedAt) return;
  emit('submit', { amountMl: amount as number, consumedAt });
}
</script>

<template>
  <q-dialog :model-value="modelValue" @update:model-value="emit('update:modelValue', $event)">
    <q-card
      class="entry-dialog surface-card"
      role="dialog"
      :aria-label="mode === 'edit' ? t('entry.edit_title') : t('entry.add_title')"
    >
      <q-card-section class="entry-dialog__header">
        <div class="entry-dialog__title-row">
          <div class="entry-dialog__icon">
            <q-icon name="water_drop" size="22px" />
          </div>
          <h2 class="entry-dialog__title">
            {{ mode === 'edit' ? t('entry.edit_title') : t('entry.add_title') }}
          </h2>
        </div>
        <q-btn flat round dense icon="close" :aria-label="t('common.close')" @click="close" />
      </q-card-section>

      <q-card-section class="entry-dialog__body">
        <q-input
          :model-value="amountInput"
          type="text"
          inputmode="numeric"
          autofocus
          outlined
          class="entry-dialog__field"
          :label="t('entry.amount_label')"
          :error="showAmountError"
          :error-message="t('validation.amount_range')"
          @update:model-value="onAmountInput"
        >
          <template #append>
            <span class="entry-dialog__suffix">ml</span>
          </template>
        </q-input>

        <q-input
          v-model="timeInput"
          type="time"
          outlined
          class="entry-dialog__field"
          :label="t('entry.time_label')"
          :aria-label="t('entry.time_aria')"
          :error="showTimeError"
          :error-message="t('validation.time_invalid')"
          :hint="mode === 'add' ? t('entry.time_helper') : undefined"
        />
      </q-card-section>

      <q-card-actions class="entry-dialog__actions">
        <q-btn flat no-caps color="primary" :label="t('common.cancel')" @click="close" />
        <q-btn
          unelevated
          no-caps
          color="primary"
          class="entry-dialog__submit"
          :label="mode === 'edit' ? t('entry.save_cta') : t('entry.add_cta')"
          @click="submit"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<style scoped>
.entry-dialog {
  width: min(380px, 92vw);
  border-radius: 24px;
}

.entry-dialog__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 4px;
}

.entry-dialog__title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.entry-dialog__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 14px;
  background: var(--glubly-water-soft);
  color: var(--q-primary);
}

.entry-dialog__title {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 700;
}

.entry-dialog__body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-top: 8px;
}

.entry-dialog__field {
  width: 100%;
}

.entry-dialog__suffix {
  font-weight: 600;
  opacity: 0.7;
}

.entry-dialog__actions {
  justify-content: flex-end;
  gap: 6px;
  padding: 8px 20px 18px;
}

.entry-dialog__submit {
  border-radius: 12px;
  padding-inline: 18px;
}
</style>
