/**
 * Small decisions behind the 2.0 client journey's controls (S8), kept pure so they are tested:
 * where a ?tab= goes, where a therapist row links, which therapists match a concern chip,
 * what Home does with a pending "please log in", and whether Back stays on Koott.
 */

import { therapistSlug } from '@/lib/therapistSlug';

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

/** A therapist's own profile, as Home links it: by name slug, else by id, else the list. */
export const therapistProfileHref = (p) => {
  const slug = p ? therapistSlug(p) : '';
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
