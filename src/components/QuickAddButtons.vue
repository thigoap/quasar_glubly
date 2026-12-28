<script setup lang="ts">
import { QUICK_ADD_AMOUNTS_ML } from '@/domain/hydration';
import { t } from '@/i18n';

withDefaults(defineProps<{ disabled?: boolean }>(), { disabled: false });

const emit = defineEmits<{
  (event: 'add', amountMl: number): void;
}>();
</script>

<template>
  <div class="quick-add" role="group" :aria-label="t('home.quick_add_title')">
    <q-btn
      v-for="amount in QUICK_ADD_AMOUNTS_ML"
      :key="amount"
      class="quick-add__btn"
      color="primary"
      text-color="white"
      unelevated
      no-caps
      :disable="disabled"
      :aria-label="t('home.quick_add_aria', { amount })"
      @click="emit('add', amount)"
    >
      <span class="quick-add__content">
        <q-icon name="water_drop" size="20px" />
        <span class="quick-add__amount">{{ amount }} ml</span>
      </span>
    </q-btn>
  </div>
</template>

<style scoped>
.quick-add {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

@media (min-width: 420px) {
  .quick-add {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.quick-add__btn {
  min-height: 64px;
  border-radius: 18px;
  padding: 10px 6px;
  font-weight: 700;
  letter-spacing: 0.01em;
  background: linear-gradient(140deg, #1490e6 0%, #0a74c4 100%) !important;
  box-shadow: 0 8px 18px -10px rgba(10, 116, 196, 0.75);
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

.quick-add__btn:active {
  transform: scale(0.97);
}

.quick-add__content {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  line-height: 1.1;
}

@media (min-width: 420px) {
  .quick-add__content {
    flex-direction: column;
  }
}

.quick-add__amount {
  font-size: 1rem;
  white-space: nowrap;
}

@media (prefers-reduced-motion: reduce) {
  .quick-add__btn {
    transition: none;
  }
}
</style>
