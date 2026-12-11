/**
 * The staff page check's decisions (story 10.3, SF-04, AD-12), kept apart from
 * src/proxy.js so they can be tested. For a request to a staff portal
 * (lib/staffRoles PORTAL_ROLES) and what koott-b said about its session
 * (lib/api/staffSession):
 *
 *   no session, or koott-b says it has ended
 *       → /staff-login?next=<the page>, the page kept only when it is this site's
 *         (lib/returnUrl safeReturnPath, the one check every return address takes)
 *   a role that may not use this portal
 *       → that role's own home (lib/staffRoles staffDestination; a client: /)
 *   koott-b could not say (down, 5xx, no answer)
 *       → refused as unavailable: the page is not sent without a role read
 *   the right role
 *       → the page, as before
 *
 * Every other page passes untouched (src/proxy.js's matcher keeps it from running
 * there at all).
 */
import { safeReturnPath } from './returnUrl';
import { mayOpenPortal, staffDestination, staffPortalOf } from './staffRoles';

export const STAFF_LOGIN = '/staff-login';

/**
 * What a staff page answers while koott-b can't be asked (the words the staff
 * screens already use for a 5xx, lib/api/request).
 */
export const UNAVAILABLE_TEXT = 'Something went wrong on our side. Please try again in a moment.';

/** Next's own query keys on client-side navigations: never part of a return address. */
const INTERNAL_QUERY = ['_rsc'];

/** The page as a return address: path and query, without Next's internal keys. */
function pageOf(pathname, search) {
  const params = new URLSearchParams(search || '');
  for (const key of INTERNAL_QUERY) params.delete(key);
  const qs = params.toString();
  return `${pathname}${qs ? `?${qs}` : ''}`;
}

/**
 * @param {{
 *   pathname: string,
 *   search?: string,
 *   origin: string,
 *   check: { status: 'none' | 'ended' | 'unknown' } | { status: 'signed-in', role: string },
 * }} o  check: 'none' when the request carries no session (koott-b is not asked)
 * @returns {{ action: 'pass' } | { action: 'redirect', to: string } | { action: 'unavailable' }}
 */
export function staffGate({ pathname, search = '', origin, check }) {
  const portal = staffPortalOf(pathname);
  if (!portal) return { action: 'pass' };
  if (check.status === 'none' || check.status === 'ended') {
    const next = safeReturnPath(pageOf(pathname, search), origin);
    return { action: 'redirect', to: next ? `${STAFF_LOGIN}?next=${encodeURIComponent(next)}` : STAFF_LOGIN };
  }
  if (check.status !== 'signed-in') return { action: 'unavailable' };
  if (mayOpenPortal(check.role, portal)) return { action: 'pass' };
  return { action: 'redirect', to: staffDestination(check.role, { next: null, origin }) || '/' };
}
