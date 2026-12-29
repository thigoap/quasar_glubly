import type { AuthChangeEvent, User } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';
import { acceptHMRUpdate, defineStore } from 'pinia';
import { isSupabaseConfigured, supabase } from '@/services/supabase/client';

export type AuthChangeSource =
  'RESTORED' | 'EXPLICIT_SIGN_OUT' | 'INITIAL_SESSION' | 'SIGNED_IN' | 'SIGNED_OUT';

export type AuthChangeHandler = (user: User | null, source: AuthChangeSource) => Promise<void>;

let authChangeHandler: AuthChangeHandler | null = null;
let authListenerAttached = false;
let skipNextInitialSessionEvent = false;

export function setAuthChangeHandler(handler: AuthChangeHandler | null): void {
  authChangeHandler = handler;
}

export function resolveOAuthRedirectUrl(): string {
  const configured = (import.meta.env.VITE_AUTH_REDIRECT_URL ?? '').trim();
  if (Capacitor.isNativePlatform()) {
    return configured || 'app.glubly.mobile://auth-callback';
  }
  if (configured) return configured;
  const base = import.meta.env.BASE_URL || '/';
  return new URL(base, window.location.origin).toString();
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null as User | null,
    configured: isSupabaseConfigured,
    initialized: false,
    signingIn: false,
    nativeDeepLinksAttached: false,
    error: '',
  }),

  getters: {
    isAuthenticated: (state): boolean => state.user !== null,
    userId: (state): string | null => state.user?.id ?? null,
    email: (state): string => state.user?.email ?? '',
    displayNameFromProvider: (state): string => {
      const metadata: unknown = state.user?.user_metadata;
      if (metadata && typeof metadata === 'object') {
        const fullName = (metadata as Record<string, unknown>).full_name;
        const name = (metadata as Record<string, unknown>).name;
        if (typeof fullName === 'string' && fullName.trim()) return fullName.trim();
        if (typeof name === 'string' && name.trim()) return name.trim();
      }
      return '';
    },
  },

  actions: {
    /** Restores the persisted session and subscribes to auth changes. */
    async initialize(): Promise<void> {
      if (this.initialized) return;
      this.initialized = true;
      if (!supabase) return;

      if (Capacitor.isNativePlatform()) void this.attachNativeDeepLinks();

      const { data } = await supabase.auth.getSession();
      const restoredUser = data.session?.user ?? null;
      this.user = restoredUser;

      if (!authListenerAttached) {
        authListenerAttached = true;
        supabase.auth.onAuthStateChange((event, session) => {
          void this.processAuthEvent(event, session?.user ?? null);
        });
      }

      if (restoredUser) {
        skipNextInitialSessionEvent = true;
        await authChangeHandler?.(restoredUser, 'RESTORED');
      }
    },

    async processAuthEvent(event: AuthChangeEvent, user: User | null): Promise<void> {
      if (event === 'INITIAL_SESSION') {
        this.user = user;
        if (skipNextInitialSessionEvent) {
          skipNextInitialSessionEvent = false;
          return;
        }
        await authChangeHandler?.(user, 'INITIAL_SESSION');
        return;
      }
      if (event === 'SIGNED_IN') {
        this.user = user;
        await authChangeHandler?.(user, 'SIGNED_IN');
        return;
      }
      if (event === 'SIGNED_OUT') {
        this.user = null;
        await authChangeHandler?.(null, 'SIGNED_OUT');
        return;
      }
      if (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        this.user = user;
      }
    },

    /**
     * Starts Google OAuth. On web/PWA the browser redirects to Google and back;
     * on native platforms the URL is opened in a system browser tab and the
     * deep-link callback is exchanged for a session.
     */
    async signInWithGoogle(): Promise<{ started: boolean; message?: string }> {
      if (!supabase) return { started: false, message: 'not_configured' };
      this.signingIn = true;
      this.error = '';
      try {
        const isNative = Capacitor.isNativePlatform();
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: resolveOAuthRedirectUrl(),
            skipBrowserRedirect: isNative,
          },
        });
        if (error) {
          this.error = error.message;
          return { started: false, message: error.message };
        }
        if (isNative && data.url) {
          const { Browser } = await import('@capacitor/browser');
          await Browser.open({ url: data.url });
        }
        return { started: true };
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown sign-in error';
        this.error = message;
        return { started: false, message };
      } finally {
        this.signingIn = false;
      }
    },

    async signOut(): Promise<void> {
      if (!supabase) return;
      try {
        await supabase.auth.signOut();
      } catch {
        // Offline or expired session: still clear the local session.
        try {
          await supabase.auth.signOut({ scope: 'local' });
        } catch {
          // Ignore: local cleanup below always runs.
        }
      }
      this.user = null;
      await authChangeHandler?.(null, 'EXPLICIT_SIGN_OUT');
    },

    async attachNativeDeepLinks(): Promise<void> {
      if (this.nativeDeepLinksAttached) return;
      this.nativeDeepLinksAttached = true;
      try {
        const { App } = await import('@capacitor/app');
        const redirectBase = resolveOAuthRedirectUrl();
        await App.addListener('appUrlOpen', ({ url }) => {
          void this.handleNativeCallback(url, redirectBase);
        });
      } catch (error) {
        console.warn('[glubly] Unable to listen for native auth callbacks', error);
      }
    },

    async handleNativeCallback(url: string, redirectBase: string): Promise<void> {
      if (!supabase || !url.startsWith(redirectBase)) return;
      try {
        const { Browser } = await import('@capacitor/browser');
        await Browser.close();
      } catch {
        // Browser may already be closed.
      }

      try {
        const parsed = new URL(url);
        const code = parsed.searchParams.get('code');
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) this.error = error.message;
          return;
        }
        if (parsed.hash) {
          const params = new URLSearchParams(parsed.hash.slice(1));
          const accessToken = params.get('access_token');
          const refreshToken = params.get('refresh_token');
          if (accessToken && refreshToken) {
            const { error } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (error) this.error = error.message;
          }
        }
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Invalid auth callback';
      }
    },
  },
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useAuthStore, import.meta.hot));
}
