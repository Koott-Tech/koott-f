/**
 * Google sign-in (AD-11, story 10.1): the one koott-f module that imports
 * supabase-js.
 *
 * Google sign-in still runs through Supabase's Google provider, but a Supabase
 * token is never a Koott login. The popup's callback page takes the Supabase
 * session from a fresh OAuth result only, hands its access token once to
 * koott-b's exchange (POST /auth/google-login), stores the koott-b session it
 * answers through lib/api/session, and signs out of Supabase. Nothing else in
 * koott-f talks to Supabase Auth.
 *
 * The OAuth client keeps Supabase's session in memory only (persistSession
 * off), so a Supabase token is never written to this browser's storage and a
 * stored one is never read back as a sign-in. supabase-js is loaded only when
 * Google sign-in or log out needs it, not with every page.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import { request } from './request';
import { storeAuthData } from './session';

/** The session koott-b's exchange answers: the user as the other sign-ins answer it, and its token. */
export interface GoogleSession {
  user: Record<string, any>;
  token: string;
}

export type GoogleSignInResult =
  | { status: 'unconfigured' }
  | { status: 'no-session' }
  | ({ status: 'signed-in' } & GoogleSession);

/** A separate storage key, so the OAuth client and the clean-up client below never share a slot. */
const OAUTH_STORAGE_KEY = 'koott-google-oauth';

const settings = (): { url: string; key: string } | null => {
  // Written out in full so Next inlines them into the browser bundle.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
};

/** Is Google sign-in set up (Supabase's URL and public key)? */
export const isGoogleSignInConfigured = (): boolean => settings() !== null;

let oauthClient: SupabaseClient | null = null;
let storedSessionClient: SupabaseClient | null = null;

/** The memory-only client the sign-in uses (start, and the callback that reads the result). */
async function getOAuthClient(): Promise<SupabaseClient | null> {
  if (oauthClient) return oauthClient;
  const s = settings();
  if (!s) return null;
  const { createClient } = await import('@supabase/supabase-js');
  oauthClient = createClient(s.url, s.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: true,
      flowType: 'implicit',
      storageKey: OAUTH_STORAGE_KEY,
    },
  });
  return oauthClient;
}

/**
 * Does this address carry a fresh OAuth result (`?code` or `#access_token`)?
 * Read it before any Supabase client loads: supabase-js clears the hash once it
 * has read it.
 */
export function hasFreshOAuthResult(href: string = typeof window !== 'undefined' ? window.location.href : ''): boolean {
  if (!href) return false;
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return false;
  }
  if (url.searchParams.get('code')) return true;
  const hash = new URLSearchParams(url.hash.replace(/^#/, ''));
  return Boolean(hash.get('access_token'));
}

/**
 * The Google sign-in page's address (Supabase's provider), which then returns
 * to `redirectTo`. The caller opens it (in the popup it already opened).
 */
export async function startGoogleSignIn(redirectTo: string): Promise<string> {
  const supabase = await getOAuthClient();
  if (!supabase) throw new Error('Supabase configuration missing');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: { access_type: 'offline', prompt: 'consent' },
      skipBrowserRedirect: true,
    },
  });
  if (error) throw new Error(error.message);
  if (!data?.url) throw new Error('Unable to start Google Sign-In popup.');
  return data.url;
}

/**
 * POST /auth/google-login { idToken }: koott-b checks the Supabase access token
 * (or a Google ID token) and answers its own session { user, token }. No stored
 * session is sent with it, and a refusal is an ApiError (nobody is signed out).
 */
export function exchangeGoogleToken(idToken: string): Promise<GoogleSession> {
  return request<GoogleSession>('/auth/google-login', {
    profile: 'staff',
    method: 'POST',
    auth: false,
    body: { idToken },
    fallback: () => 'Google sign-in failed. Please try again.',
    offline: null,
  });
}

/**
 * The callback's step, once it has seen a fresh OAuth result: read the
 * Supabase session from the address, trade its access token once at koott-b's
 * exchange, store koott-b's session (lib/api/session, "Remember me" on, as
 * today), and sign out of Supabase.
 */
export async function completeGoogleSignIn(): Promise<GoogleSignInResult> {
  const supabase = await getOAuthClient();
  if (!supabase) return { status: 'unconfigured' };
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const accessToken = data?.session?.access_token;
  if (!accessToken) return { status: 'no-session' };
  try {
    const session = await exchangeGoogleToken(accessToken);
    if (!session?.token || !session?.user) throw new Error('Google sign-in failed. Please try again.');
    storeAuthData({ token: session.token, user: session.user, remember: true });
    return { status: 'signed-in', user: session.user, token: session.token };
  } finally {
    // The Supabase session has done its one job, whether koott-b took it or not.
    await supabase.auth.signOut().catch(() => undefined);
  }
}

/**
 * Log out: sign out of Supabase too — the in-memory OAuth session if this page
 * has one, and any Supabase session an older koott-f kept in this browser's
 * storage — so nothing Supabase holds can sign anyone back in.
 */
export async function signOutOfSupabase(): Promise<void> {
  const s = settings();
  if (!s) return;
  const jobs: Promise<unknown>[] = [];
  if (oauthClient) jobs.push(oauthClient.auth.signOut());
  if (!storedSessionClient) {
    const { createClient } = await import('@supabase/supabase-js');
    storedSessionClient = createClient(s.url, s.key, {
      auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  jobs.push(storedSessionClient.auth.signOut());
  await Promise.allSettled(jobs);
}
