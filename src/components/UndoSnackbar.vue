<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue';
import { t } from '@/i18n';

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    message: string;
    canUndo?: boolean;
  }>(),
  { canUndo: false },
);

const emit = defineEmits<{
  (event: 'update:modelValue', value: boolean): void;
  (event: 'undo'): void;
}>();

let hideTimer: number | null = null;

function clearTimer(): void {
  if (hideTimer !== null) {
    window.clearTimeout(hideTimer);
    hideTimer = null;
  }
}

watch(
  () => props.modelValue,
  (open) => {
    clearTimer();
    if (!open) return;
    hideTimer = window.setTimeout(
      () => emit('update:modelValue', false),
      props.canUndo ? 5000 : 2200,
    );
  },
);

onBeforeUnmount(clearTimer);

function undo(): void {
  clearTimer();
  emit('undo');
  emit('update:modelValue', false);
}
</script>

<template>
  <Transition name="undo-snackbar">
    <div v-if="modelValue" class="undo-snackbar" role="status" aria-live="polite">
      <span class="undo-snackbar__message">{{ message }}</span>
      <button v-if="canUndo" type="button" class="undo-snackbar__action" @click="undo">
        {{ t('common.undo') }}
      </button>
    </div>
  </Transition>
</template>

<style scoped>
.undo-snackbar {
  position: fixed;
  left: 50%;
  bottom: calc(88px + env(safe-area-inset-bottom, 0px));
  transform: translateX(-50%);
  z-index: 3000;
  display: flex;
  align-items: center;
  gap: 12px;
  width: max-content;
  max-width: min(440px, 92vw);
  padding: 10px 12px 10px 18px;
  border-radius: 16px;
  background: #10263a;
  color: #ffffff;
  font-size: 0.92rem;
  font-weight: 500;
  box-shadow: 0 14px 30px -10px rgba(8, 30, 50, 0.55);
}

.undo-snackbar__message {
  min-width: 0;
  overflow-wrap: anywhere;
}

.undo-snackbar__action {
  appearance: none;
  flex-shrink: 0;
  min-height: 40px;
  padding: 0 14px;
  border: none;
  border-radius: 10px;
  background: rgba(125, 211, 252, 0.18);
  color: #7dd3fc;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.undo-snackbar__action:focus-visible {
  outline: 2px solid #7dd3fc;
  outline-offset: 2px;
}

.undo-snackbar-enter-active,
.undo-snackbar-leave-active {
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
}

.undo-snackbar-enter-from,
.undo-snackbar-leave-to {
  opacity: 0;
  transform: translate(-50%, 12px);
}

@media (prefers-reduced-motion: reduce) {
  .undo-snackbar-enter-active,
  .undo-snackbar-leave-active {
    transition: none;
  }
}
</style>
