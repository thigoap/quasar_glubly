<script setup lang="ts">
import { useQuasar } from 'quasar';
import { watch } from 'vue';
import { usePreferencesStore } from '@/stores/preferences';

const $q = useQuasar();
const preferences = usePreferencesStore();

// Keeps Quasar's Dark plugin in sync with the persisted theme preference.
watch(
  () => preferences.theme,
  (theme) => {
    $q.dark.set(theme === 'auto' ? 'auto' : theme === 'dark');
  },
  { immediate: true },
);
</script>

<template>
  <router-view />
</template>
