import { defineCapacitorConfig } from '@quasar/app-vite/capacitor';

export default defineCapacitorConfig({
  appId: 'app.glubly.mobile',
  appName: 'Glubly',
  server: {
    // Uses the https:// scheme on Android so service workers and secure APIs behave like on the web.
    androidScheme: 'https',
  },
});
