// Google sign-in's popup hand-off (story 10.6, AD-11; reworks 10.1's).
//
// "Continue with Google" makes an attempt id and opens the popup; the popup goes
// through Google and Supabase and comes back to /auth/callback?mode=popup&attempt=…,
// which trades the result at koott-b (lib/api/auth) and then announces "signed in"
// or "failed" here, tagged with that attempt id, and closes itself. The page that
// pressed the button listens here and acts only on its own attempt id.
//
// A same-origin BroadcastChannel, not the opener window: a popup that went through
// another site's pages and comes back to a page with a COOP that isolates it is moved
// to a new browsing context group and loses its opener, while same-origin pages of one
// browser profile still share the channel. So every page keeps COOP same-origin-allow-popups (no
// exception for /auth/callback), and the hand-off would work under same-origin too.
// The session is koott-b's httpOnly cookie (10.2): a message names who signed in
// and the checked return path, never a token.
//
// Without BroadcastChannel (or with no valid attempt id) there is no hand-off and
// sign-in takes the full-page path: same tab to Google, back to the return path.

/** The one channel name for Google sign-in results. */
export const GOOGLE_SIGN_IN_CHANNEL = 'koott-google-sign-in';
/** The one message type on it. */
export const GOOGLE_SIGN_IN_RESULT = 'koott:google-sign-in-result';

const ATTEMPT_ID = /^[A-Za-z0-9_-]{16,64}$/;

/** True for an attempt id: 16 to 64 letters, digits, `-` or `_`. */
export function isAttemptId(value) {
  return typeof value === 'string' && ATTEMPT_ID.test(value);
}

/** A fresh random attempt id (32 base64url characters, 192 bits). */
export function newAttemptId() {
  const bytes = new Uint8Array(24);
  globalThis.crypto.getRandomValues(bytes);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** True where this browser can hand a result over (BroadcastChannel; Safari from 15.4). */
export function canHandOff() {
  return typeof globalThis.BroadcastChannel === 'function';
}

/** The sign-in channel, or null where the browser has none. The caller closes it. */
export function openSignInChannel() {
  return canHandOff() ? new globalThis.BroadcastChannel(GOOGLE_SIGN_IN_CHANNEL) : null;
}

/**
 * Announce one attempt's result: `{ type, attempt, success, payload }`. On success
 * the payload is `{ user, returnUrl }`, on failure `{ error }`; never a token.
 * Returns false (nothing sent) for a bad attempt id or a browser with no channel.
 */
export function announceSignInResult(attempt, success, payload) {
  if (!isAttemptId(attempt)) return false;
  const channel = openSignInChannel();
  if (!channel) return false;
  try {
    channel.postMessage({ type: GOOGLE_SIGN_IN_RESULT, attempt, success: success === true, payload: payload ?? null });
    return true;
  } finally {
    channel.close();
  }
}

/**
 * The result in `data` if it answers `attempt`, else null: another attempt id, no
 * attempt id, or a type this page does not know changes nothing.
 */
export function readSignInResult(data, attempt) {
  if (!data || typeof data !== 'object') return null;
  if (data.type !== GOOGLE_SIGN_IN_RESULT) return null;
  if (!isAttemptId(attempt) || data.attempt !== attempt) return null;
  return { success: data.success === true, payload: data.payload && typeof data.payload === 'object' ? data.payload : {} };
}
