/**
 * Google sign-in (AD-11, story 10.1): the one koott-f module that imports
 * supabase-js.
 *
 * Google sign-in still runs through Supabase's Google provider, but a Supabase
 * token is never a Koott login. The popup's callback page takes the Supabase
 * session from a fresh OAuth result only, hands its access token once to
 * koott-b's exchange (POST /auth/google-login), which sets the koott-b session
 * cookie and answers the user (kept through lib/api/session), and signs out of
 * Supabase. Nothing else in koott-f talks to Supabase Auth.
 *
 * Also the session's two calls of its own (story 10.2): `confirmSession` (on load,
 * GET /auth/profile: is the cookie still good?) and `endServerSession` (log out,
 * POST /auth/logout: koott-b revokes it and clears the cookie).
 *
 * The OAuth client keeps Supabase's session in memory only (persistSession
 * off), so a Supabase token is never written to this browser's storage and a
 * stored one is never read back as a sign-in. supabase-js is loaded only when
 * Google sign-in or log out needs it, not with every page.
 *
 * A build with NEXT_PUBLIC_GOOGLE_SIGN_IN=direct (./googleSetting) uses ./googleDirect
 * instead: nothing here calls Supabase then, whatever its settings, and supabase-js is
 * left out of the built files (story 4.1).
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import { authApi } from './client';
import { isGoogleSignInDirect } from './googleSetting';
import { request } from './request';
import { storeAuthData } from './session';

/** What koott-b's exchange answers: the user as the other sign-ins answer it (the session is the cookie it sets). */
export interface GoogleSession {
  user: Record<string, any>;
}

export type GoogleSignInResult =
  | { status: 'unconfigured' }
  | { status: 'no-session' }
  | ({ status: 'signed-in' } & GoogleSession);

/** A separate storage key, so the OAuth client and the clean-up client below never share a slot. */
const OAUTH_STORAGE_KEY = 'koott-google-oauth';

const settings = (): { url: string; key: string } | null => {
  if (isGoogleSignInDirect()) return null;
  // Written out in full so Next inlines them into the browser bundle.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
};

/**
 * supabase-js, or null in a direct build. The setting is compared here, in full, so the
 * bundler drops the import (and with it the package) from a direct build.
 */
const loadSupabase = () => (process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN === 'direct' ? null : import('@supabase/supabase-js'));

/** Is Google sign-in set up: direct (koott-b knows the rest), or Supabase's URL and public key? */
export const isGoogleSignInConfigured = (): boolean => isGoogleSignInDirect() || settings() !== null;

let oauthClient: SupabaseClient | null = null;
let storedSessionClient: SupabaseClient | null = null;

/** The memory-only client the sign-in uses (start, and the callback that reads the result). */
async function getOAuthClient(): Promise<SupabaseClient | null> {
  if (oauthClient) return oauthClient;
  const s = settings();
  const library = s && await loadSupabase();
  if (!s || !library) return null;
  const { createClient } = library;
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
 * (or a Google ID token), sets its session cookie and answers { user }. A refusal
 * is an ApiError (nobody is signed out).
 */
export function exchangeGoogleToken(idToken: string): Promise<GoogleSession> {
  return request<GoogleSession>('/auth/google-login', {
    profile: 'staff',
    method: 'POST',
    body: { idToken },
    fallback: () => 'Google sign-in failed. Please try again.',
    offline: null,
  });
}

/**
 * The callback's step, once it has seen a fresh OAuth result: read the
 * Supabase session from the address, trade its access token once at koott-b's
 * exchange (koott-b sets the session cookie), keep the user it answers
 * (lib/api/session, "Remember me" on, as today), and sign out of Supabase.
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
    if (!session?.user) throw new Error('Google sign-in failed. Please try again.');
    storeAuthData({ user: session.user, remember: true });
    return { status: 'signed-in', user: session.user };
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
    const library = await loadSupabase();
    if (!library) return;
    storedSessionClient = library.createClient(s.url, s.key, {
      auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  jobs.push(storedSessionClient.auth.signOut());
  await Promise.allSettled(jobs);
}

// ---- the session's own calls (story 10.2) ------------------------------------

export type SessionCheck =
  | { status: 'signed-in'; user: Record<string, any> | null }
  | { status: 'ended' }
  | { status: 'unknown' };

/**
 * On load, for a browser that holds a signed-in profile: GET /auth/profile with
 * the cookie. 200 → still signed in (with the fresh user when the answer has one);
 * 401 → the cookie has ended (expired, revoked, or never set: an older build's
 * token); anything else (offline, 5xx) → unknown, keep what is shown. Never
 * signs anyone out or redirects by itself.
 */
export async function confirmSession(): Promise<SessionCheck> {
  let res: Response;
  try {
    res = await request<Response>('/auth/profile', { profile: 'response' });
  } catch {
    return { status: 'unknown' };
  }
  if (res.status === 401) return { status: 'ended' };
  if (!res.ok) return { status: 'unknown' };
  const body: any = await res.json().catch(() => null);
  const user = body?.data?.user;
  return { status: 'signed-in', user: user && typeof user === 'object' && user.id ? user : null };
}

/**
 * Log out on the server: POST /auth/logout (koott-b revokes the session and clears
 * the cookie). Started before the browser forgets the user, and sent keepalive so
 * leaving the page doesn't cancel it. Never throws.
 */
export async function endServerSession(): Promise<void> {
  try {
    await authApi.logout();
  } catch {
    // Offline or koott-b down: the browser still forgets the user; the cookie ends with its life.
  }
}
