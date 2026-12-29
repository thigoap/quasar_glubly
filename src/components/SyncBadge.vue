<script setup lang="ts">
import { useRouter } from 'vue-router';
import { useSyncPresentation } from '@/composables/useSyncPresentation';
import { t } from '@/i18n';
import { useAuthStore } from '@/stores/auth';
import { useSyncStore } from '@/stores/sync';

const router = useRouter();
const sync = useSyncStore();
const auth = useAuthStore();
const presentation = useSyncPresentation();

function onClick(): void {
  if (auth.isAuthenticated && sync.state !== 'syncing') {
    void sync.syncNow();
    return;
  }
  void router.push({ name: 'settings' });
}
</script>

<template>
  <q-btn
    flat
    round
    class="sync-badge"
    :class="{ 'sync-badge--spinning': presentation.spinning }"
    :icon="presentation.icon"
    :color="presentation.color"
    :aria-label="`${t('sync.label')}: ${presentation.label}`"
    @click="onClick"
  >
    <q-tooltip>{{ presentation.label }}</q-tooltip>
  </q-btn>
</template>

<style scoped>
.sync-badge {
  width: 44px;
  height: 44px;
}

.sync-badge--spinning :deep(.q-icon) {
  animation: glubly-spin 1.1s linear infinite;
}

@keyframes glubly-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .sync-badge--spinning :deep(.q-icon) {
    animation: none;
  }
}
</style>
