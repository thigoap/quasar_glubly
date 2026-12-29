<script setup lang="ts">
import { t } from '@/i18n';
import type { WaterEntry } from '@/types/models';
import { formatTime } from '@/utils/format';

defineProps<{
  entries: WaterEntry[];
}>();

const emit = defineEmits<{
  (event: 'edit', entry: WaterEntry): void;
  (event: 'delete', entry: WaterEntry): void;
}>();
</script>

<template>
  <ul class="entry-list">
    <li v-for="entry in entries" :key="entry.id" class="entry-row">
      <span class="entry-row__icon" aria-hidden="true">
        <q-icon name="water_drop" size="20px" />
      </span>
      <span class="entry-row__info">
        <span class="entry-row__amount">{{ entry.amountMl }} ml</span>
        <span class="entry-row__time">{{ formatTime(entry.consumedAt) }}</span>
      </span>
      <span class="entry-row__actions">
        <q-btn
          flat
          round
          class="entry-row__btn"
          icon="edit"
          color="primary"
          :aria-label="t('home.edit_aria', { amount: entry.amountMl })"
          @click="emit('edit', entry)"
        />
        <q-btn
          flat
          round
          class="entry-row__btn"
          icon="delete_outline"
          color="negative"
          :aria-label="t('home.delete_aria', { amount: entry.amountMl })"
          @click="emit('delete', entry)"
        />
      </span>
    </li>
  </ul>
</template>

<style scoped>
.entry-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.entry-row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 60px;
  padding: 6px 8px 6px 12px;
  border-radius: 16px;
  background: var(--glubly-water-soft);
}

.entry-row__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 12px;
  background: var(--glubly-surface);
  color: var(--q-primary);
  flex-shrink: 0;
}

.entry-row__info {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
  flex: 1;
  min-width: 0;
}

.entry-row__amount {
  font-weight: 700;
  font-size: 1rem;
}

.entry-row__time {
  font-size: 0.82rem;
  color: var(--glubly-text-soft);
}

.entry-row__actions {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.entry-row__btn {
  width: 44px;
  height: 44px;
  min-width: 44px;
  min-height: 44px;
}
</style>
