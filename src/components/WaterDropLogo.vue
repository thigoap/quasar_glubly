<script setup lang="ts">
withDefaults(defineProps<{ size?: number }>(), { size: 28 });

// The PNG lives in /public, so Vite's base URL keeps it reachable on any deployment path.
const logoSrc = `${import.meta.env.BASE_URL}glubly_icon-transparent.png`;
</script>

<template>
  <img
    :src="logoSrc"
    :width="size"
    :height="size"
    :style="{ width: `${size}px`, height: `${size}px` }"
    alt=""
    aria-hidden="true"
    draggable="false"
    class="water-drop-logo"
  />
</template>

<style scoped>
.water-drop-logo {
  display: block;
  flex-shrink: 0;
  object-fit: contain;
}
</style>
