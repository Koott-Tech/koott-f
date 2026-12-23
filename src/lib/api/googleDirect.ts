/**
 * Google sign-in with no Supabase in between (story 4.1; NEXT_PUBLIC_GOOGLE_SIGN_IN=direct).
 *
 * koott-b makes Google's address (its state, nonce and code challenge) and sets a short-lived
 * cookie this page cannot read; the person goes to Google; Google sends them to /auth/callback
 * with a one-time code; that page hands the code and the state to koott-b, which trades them,
 * decides the account and sets the session cookie. Neither is ever kept, logged or passed on
 * here. The other half of the return page is lib/googleReturn.
 */

import { ApiError } from './errors';
import { request } from './request';
import { storeAuthData } from './session';
import type { GoogleSession } from './auth';

export const GOOGLE_FAILED = 'Google sign-in failed. Please try again.';
/** koott-b's own words when Google sign-in is off there. */
export const GOOGLE_NOT_AVAILABLE = 'Google sign-in is not available';

/** The only site a sign-in may go to. There is no setting for another one: tests answer this address themselves. */
const GOOGLE_ORIGIN = 'https://accounts.google.com';
const START_TIMEOUT_MS = 15_000;

/** Google's address as it will be opened. Throws on any other one. */
export function googleAddress(raw: unknown): string {
  let url: URL | null = null;
  try {
    url = new URL(String(raw));
  } catch { /* not an address */ }
  if (!url || url.origin !== GOOGLE_ORIGIN || url.username || url.password) throw new Error(GOOGLE_FAILED);
  return url.href;
}

export interface GoogleStart {
  mode: 'popup' | 'page';
  attempt: string;
  /** Link Google to the account that is signed in, instead of signing in with it. */
  link?: boolean;
}

/**
 * POST /auth/google/start → Google's address, for the caller to open. The page the person is on
 * is not named: the state passes through Google, and that page can be about a condition
 * (lib/googleReturn keeps it in the tab). Throws with words to
 * show: "not available" when koott-b has direct sign-in off (503) or does not know it (404),
 * and koott-b's own sentence after too many tries (429).
 */
export async function startDirectGoogleSignIn({ mode, attempt, link }: GoogleStart): Promise<string> {
  let answer: { url?: unknown } | null;
  try {
    answer = await request('/auth/google/start', {
      profile: 'staff',
      method: 'POST',
      body: { redirectUri: `${window.location.origin}/auth/callback`, mode, attempt, ...(link ? { link: true } : {}) },
      signal: AbortSignal.timeout(START_TIMEOUT_MS),
    });
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 0;
    if (error instanceof ApiError && status === 429 && error.message) throw new Error(error.message); // too many tries: how long to wait
    throw new Error(status === 503 || status === 404 ? GOOGLE_NOT_AVAILABLE : GOOGLE_FAILED);
  }
  return googleAddress(answer?.url);
}

/**
 * POST /auth/google-login { code, state }: koott-b sets its session cookie and answers the
 * user, kept as after every sign-in. A refusal is an ApiError and changes nothing here.
 */
export async function completeDirectGoogleSignIn({ code, state }: { code: string; state: string }): Promise<{ status: 'signed-in' } & GoogleSession> {
  const session = await request<GoogleSession | null>('/auth/google-login', {
    profile: 'staff',
    method: 'POST',
    body: { code, state },
    fallback: () => GOOGLE_FAILED,
    offline: GOOGLE_FAILED,
  });
  if (!session?.user) throw new Error(GOOGLE_FAILED);
  storeAuthData({ user: session.user, remember: true });
  return { status: 'signed-in', user: session.user };
}
