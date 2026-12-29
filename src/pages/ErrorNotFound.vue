<script setup lang="ts">
import { t } from '@/i18n';
</script>

<template>
  <q-page class="not-found">
    <div class="not-found__card surface-card">
      <span class="not-found__icon" aria-hidden="true">
        <q-icon name="water_drop" size="36px" />
      </span>
      <p class="not-found__code" aria-hidden="true">404</p>
      <h1 class="not-found__title">{{ t('not_found.title') }}</h1>
      <p class="not-found__subtitle">{{ t('not_found.subtitle') }}</p>
      <q-btn
        unelevated
        no-caps
        color="primary"
        icon="home"
        class="not-found__btn"
        :label="t('not_found.back')"
        :to="{ name: 'home' }"
      />
    </div>
  </q-page>
</template>

<style scoped>
.not-found {
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
}

.not-found__card {
  width: 100%;
  max-width: 420px;
  padding: 30px 24px 26px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 8px;
}

.not-found__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 68px;
  height: 68px;
  border-radius: 24px;
  background: var(--glubly-water-soft);
  color: var(--q-primary);
}

.not-found__code {
  margin: 6px 0 0;
  font-size: 2.4rem;
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1;
  color: var(--q-primary);
}

.not-found__title {
  margin: 0;
  font-size: 1.3rem;
  font-weight: 800;
}

.not-found__subtitle {
  margin: 0 0 10px;
  font-size: 0.92rem;
  line-height: 1.45;
  color: var(--glubly-text-soft);
}

.not-found__btn {
  border-radius: 14px;
  min-height: 46px;
  font-weight: 700;
  padding-inline: 18px;
}
</style>
