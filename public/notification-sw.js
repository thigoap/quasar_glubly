/*
 * Imported into the generated Workbox service worker via `importScripts`
 * (see `pwa.extendPWAGenerateSWOptions` in quasar.config.ts).
 *
 * Hydration reminders are displayed as local notifications through the service
 * worker registration. Clicking one focuses an existing app window or opens a
 * new one on the home screen.
 */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = new URL('./', self.registration.scope).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) return client.focus();
      }
      return self.clients.openWindow ? self.clients.openWindow(targetUrl) : undefined;
    }),
  );
});
