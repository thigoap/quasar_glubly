import { register } from 'register-service-worker';

// Quasar injects the generated service worker file name (see quasar.config.ts).
register(import.meta.env.QUASAR_SERVICE_WORKER_FILE, {
  ready() {
    // Service worker is active: offline caching is available.
  },

  registered() {
    // Service worker has been registered.
  },

  cached() {
    // App shell has been cached for offline use.
  },

  updatefound() {
    // A new version is being downloaded.
  },

  updated() {
    // A new version is available; the next launch will use it.
  },

  offline() {
    // The app keeps working from the local IndexedDB store while offline.
  },

  error(error) {
    console.warn('[glubly] Service worker registration error', error);
  },
});
