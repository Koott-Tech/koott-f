/**
 * Small decisions behind the 2.0 client journey's controls (S8), kept pure so they are tested:
 * where a ?tab= goes, where a therapist row links, which therapists match a concern chip,
 * what Home does with a pending "please log in", and whether Back stays on Koott.
 */

import { profileSlug } from '@/lib/therapistSlug';
import { safeReturnPath } from '@/lib/returnUrl';
import { sheetHistory } from '@/lib/sheetHistory';

/** The pages that exist under app/profile/. Anything else in ?tab= just shows Account. */
export const PROFILE_TABS = new Set([
  'contact', 'messages', 'packages', 'payments', 'profile', 'receipts', 'refunds', 'reports', 'sessions',
]);

/** `/profile?tab=X` → the page to redirect to, or '' to stay on Account. */
export const profileTabPath = (params) => {
  const tab = params?.get?.('tab');
  if (!tab || !PROFILE_TABS.has(tab)) return '';
  // Legacy tab=contact pointed at what is now /profile/profile.
  return `/profile/${tab === 'contact' ? 'profile' : tab}`;
};

/** A therapist's own profile, as Home links it: by its slug, else by id, else the list. */
export const therapistProfileHref = (p) => {
  const slug = p ? profileSlug(p) : '';
  if (slug) return `/service-page/${slug}`;
  if (p?.id) return `/therapist-profile?doctor=${encodeURIComponent(p.id)}`;
  return '/book-malayali-psychologists';
};

/** Whether a therapist lists `concern` (case- and space-insensitive). No concern matches all. */
export const matchesConcern = (t, concern) => {
  const want = String(concern || '').trim().toLowerCase();
  if (!want) return true;
  return (t?.area_of_expertise || []).some((c) => String(c).trim().toLowerCase() === want);
};

/**
 * Sessions of a pack still free to book. GET /clients/packages sends two counts:
 * `remaining_sessions` is left to *complete* (a booked, not yet held session still counts),
 * `remaining_sessions_for_booking` is left to *book* — what "Left to use" and Book Follow-up
 * mean. Older shapes without the second count fall back to the first.
 */
export const packLeftToBook = (p) => {
  if (!p) return 0;
  const n = p.remaining_sessions_for_booking ?? p.remaining_sessions;
  return Math.max(Number(n) || 0, 0);
};

/** The meeting link opens this long before the start (Account, Session details). */
export const JOIN_EARLY_MS = 15 * 60 * 1000;

const dayIn = (d, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

/**
 * What the Join button says, so a disabled one explains itself:
 *   open, with a link       "Join Session"
 *   open, no link yet       "Link on its way"   (the Meet link is made after booking)
 *   opens later today       "Join opens at 8:45 AM"  (in the viewer's zone)
 *   opens on a later day    "Join opens 15 min before"
 */
export const joinLabel = ({ at, now = Date.now(), tz = 'Asia/Kolkata', hasLink = true }) => {
  if (!(at instanceof Date) || Number.isNaN(at.getTime())) return 'Join Session';
  const opens = new Date(at.getTime() - JOIN_EARLY_MS);
  if (now >= opens.getTime()) return hasLink ? 'Join Session' : 'Link on its way';
  if (dayIn(opens, tz) === dayIn(new Date(now), tz)) {
    const time = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(opens);
    return `Join opens at ${time}`;
  }
  return 'Join opens 15 min before';
};

export const AUTH_ERROR_KEY = 'auth_error';

/**
 * What Home does with a pending `auth_error` (set by profile/layout.js on a signed-out
 * visit): 'open' the login sheet, 'clear' it (already signed in), or null (nothing to do).
 */
export const pendingLoginAction = ({ loading, signedIn, pending }) => {
  if (loading || !pending) return null;
  return signedIn ? 'clear' : 'open';
};

/**
 * Whether Back stays on Koott. The Navigation API lists only this site's entries, so
 * canGoBack is exactly that; without it, a same-origin referrer is the best guess
 * (history.length also counts other sites and the new-tab page).
 */
export const hasInAppHistory = (win) => {
  if (!win) return false;
  const nav = win.navigation;
  if (nav && typeof nav.canGoBack === 'boolean') return nav.canGoBack;
  try {
    const ref = win.document?.referrer;
    return !!ref && new URL(ref).origin === win.location.origin;
  } catch (_) {
    return false;
  }
};

/**
 * Where a page's own Back goes (story 3.12; EX-13, UX-20): 'back' when there is
 * in-app history, else the screen's fallback, which is always a Koott path
 * (lib/returnUrl's check; anything else becomes Home).
 */
export const backStep = (win, fallback) => {
  if (hasInAppHistory(win)) return 'back';
  const origin = win?.location?.origin;
  return (origin && safeReturnPath(fallback, origin)) || '/';
};

/**
 * The one rule for every reference page's back button and BackBar: back one
 * step when there is in-app history, else to `fallback` with a replace, so a
 * second Back does not loop. If a sheet's history entry is still on top
 * (lib/sheetHistory), it is popped first, so the decision is made on the
 * page's own entry.
 *
 *   goBack(router, '/profile');
 */
export function goBack(router, fallback, win = typeof window === 'undefined' ? null : window) {
  if (!win || !router) return;
  if (sheetHistory.stepOff(() => goBack(router, fallback, win))) return;
  const to = backStep(win, fallback);
  if (to === 'back') router.back();
  else router.replace(to);
}
