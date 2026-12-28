<script setup lang="ts">
// Minimal layout for full-screen routes (onboarding, error page).
// QPage requires a QLayout ancestor, so every routed page lives under one.
</script>

<template>
  <q-layout view="hHh lpR fFf">
    <q-page-container>
      <router-view />
    </q-page-container>
  </q-layout>
</template>
