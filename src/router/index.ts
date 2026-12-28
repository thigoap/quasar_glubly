import { defineRouter } from '#q-app';
import {
  createMemoryHistory,
  createRouter,
  createWebHashHistory,
  createWebHistory,
} from 'vue-router';
import { usePreferencesStore } from '@/stores/preferences';
import routes from './routes';

export default defineRouter((/* { store, ssrContext } */) => {
  const createHistory = import.meta.env.QUASAR_SERVER
    ? createMemoryHistory
    : import.meta.env.QUASAR_VUE_ROUTER_MODE === 'history'
      ? createWebHistory
      : createWebHashHistory;

  const router = createRouter({
    scrollBehavior: () => ({ left: 0, top: 0 }),
    routes,
    history: createHistory(import.meta.env.QUASAR_VUE_ROUTER_BASE),
  });

  router.beforeEach((to) => {
    const preferences = usePreferencesStore();
    if (!preferences.loaded) return true;

    if (!preferences.onboardingCompleted && to.name !== 'onboarding') {
      return { name: 'onboarding' };
    }
    if (preferences.onboardingCompleted && to.name === 'onboarding') {
      return { name: 'home' };
    }
    if (to.name === 'not-found') return true;
    return true;
  });

  return router;
});
