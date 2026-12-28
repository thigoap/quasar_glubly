/**
 * Type definitions for the custom VITE_ variables used by the app.
 * Quasar exposes variables with the `VITE_` prefix because `build.env.clientPrefix`
 * is configured in quasar.config.ts.
 */
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_AUTH_REDIRECT_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
