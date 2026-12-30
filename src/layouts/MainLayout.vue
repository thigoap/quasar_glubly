<script setup lang="ts">
import { useQuasar } from 'quasar';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
/* import SyncBadge from '@/components/SyncBadge.vue'; */
import WaterDropLogo from '@/components/WaterDropLogo.vue';
import { t, type MessageKey } from '@/i18n';
/* import { usePreferencesStore } from '@/stores/preferences'; */

type TabName = 'home' | 'history' | 'settings';

interface NavTab {
  name: TabName;
  labelKey: MessageKey;
  icon: string;
  activeIcon: string;
}

const $q = useQuasar();
const route = useRoute();
const router = useRouter();
/* const preferences = usePreferencesStore(); */

const tabs: NavTab[] = [
  { name: 'home', labelKey: 'nav.home', icon: 'water_drop', activeIcon: 'water_drop' },
  {
    name: 'history',
    labelKey: 'nav.history',
    icon: 'calendar_month',
    activeIcon: 'calendar_month',
  },
  { name: 'settings', labelKey: 'nav.settings', icon: 'settings', activeIcon: 'settings' },
];

const activeTab = computed<TabName>(() => {
  if (route.name === 'history' || route.name === 'settings') return route.name;
  return 'home';
});

const isDark = computed(() => $q.dark.isActive);

function navigate(name: TabName): void {
  if (route.name !== name) void router.push({ name });
}

/*
function toggleTheme(): void {
  void preferences.setTheme(isDark.value ? 'light' : 'dark');
} */
</script>

<template>
  <q-layout view="hHh lpR fFf" class="glubly-layout">
    <q-header class="app-header" :class="{ 'app-header--dark': isDark }">
      <q-toolbar class="app-header__bar">
        <div class="app-header__brand">
          <WaterDropLogo :size="30" />
          <div class="app-header__brand-text">
            <span class="app-header__name">{{ t('app.name') }}</span>
            <!-- <span class="app-header__tagline">{{ t('app.tagline') }}</span> -->
          </div>
        </div>

        <div class="app-header__actions">
          <!-- <SyncBadge /> -->
          <!--
          <q-btn
            flat
            round
            class="app-header__theme"
            :icon="isDark ? 'light_mode' : 'dark_mode'"
            color="primary"
            :aria-label="t('theme.toggle_aria')"
            @click="toggleTheme"
          > 
            <q-tooltip>{{ t('theme.toggle_aria') }}</q-tooltip>
          </q-btn> -->
        </div>
      </q-toolbar>
    </q-header>

    <q-page-container>
      <router-view />
    </q-page-container>

    <q-footer class="bottom-nav-wrap">
      <nav class="bottom-nav" :aria-label="t('nav.aria')">
        <button
          v-for="tab in tabs"
          :key="tab.name"
          type="button"
          class="bottom-nav__item"
          :class="{ 'is-active': activeTab === tab.name }"
          :aria-current="activeTab === tab.name ? 'page' : undefined"
          @click="navigate(tab.name)"
        >
          <span class="bottom-nav__icon">
            <q-icon :name="activeTab === tab.name ? tab.activeIcon : tab.icon" size="24px" />
          </span>
          <!-- <span class="bottom-nav__label">{{ t(tab.labelKey) }}</span> -->
        </button>
      </nav>
    </q-footer>
  </q-layout>
</template>

<style scoped>
.glubly-layout {
  background: transparent;
}

.app-header {
  background: var(--glubly-header-bg);
  color: var(--glubly-text);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--glubly-border);
  box-shadow: none;
  padding-top: env(safe-area-inset-top, 0px);
}

.app-header__bar {
  min-height: 52px;
  padding: 0px 12px;
  gap: 8px;
}

.app-header__brand {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-width: 0;
  flex: 1;
}

.app-header__brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
  min-width: 0;
}

.app-header__name {
  font-size: 1.6rem;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.app-header__tagline {
  font-size: 0.74rem;
  color: var(--glubly-text-soft);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.app-header__actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.app-header__theme {
  width: 44px;
  height: 44px;
}

.bottom-nav-wrap {
  background: var(--glubly-header-bg);
  backdrop-filter: blur(14px);
  border-top: 1px solid var(--glubly-border);
  box-shadow: none;
  padding-bottom: env(safe-area-inset-bottom, 0px);
}

.bottom-nav {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  width: 100%;
  max-width: 720px;
  margin: 0 auto;
  /* padding: 6px 10px; */
  gap: 4px;
}

.bottom-nav__item {
  appearance: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 52px;
  padding: 4px 6px;
  border: none;
  /* border-radius: 8px; */
  background: transparent;
  color: var(--glubly-text-soft);
  font: inherit;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    color 0.16s ease;
}

.bottom-nav__item:active {
  transform: scale(0.97);
}

.bottom-nav__item:focus-visible {
  outline: 2px solid var(--q-primary);
  outline-offset: 2px;
}

.bottom-nav__item.is-active {
  background: var(--glubly-water-soft);
  color: var(--q-primary);
}

.bottom-nav__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 26px;
}

.bottom-nav__label {
  font-size: 0.78rem;
  font-weight: 700;
  line-height: 1.1;
}

@media (prefers-reduced-motion: reduce) {
  .bottom-nav__item {
    transition: none;
  }
}
</style>
