/**
 * Page transitions (D1.4, MO1): which move a route change is.
 *
 * app/template.js wraps every public and client page in React's <ViewTransition>
 * and, once the new page has committed, writes the move on <html> as
 * `data-k-page-nav` for the CSS in app/motion.css to read:
 *
 *   'forward'  listing → profile → booking, one step deeper: the old page fades
 *              out moving 12 px left, the new one fades in from 12 px right
 *   'back'     the same steps the other way: the slide mirrors
 *   'fade'     every other change of page: fade out 150 ms, fade in 220 ms
 *   null       no animation (first load, same page, staff portals)
 */
import { isDashboardPath } from './staffRoles';

/** The attribute on <html> the page-transition CSS reads (motion.css). */
export const PAGE_NAV_ATTR = 'data-k-page-nav';

/** Staff pages beyond the dashboards that keep their own (no) page motion. */
const STAFF_EXTRA = ['/tasks', '/board-kit'];

const under = (p, pre) => p === pre || p.startsWith(`${pre}/`);

/** A staff portal page: no page transition there, as before D1.4. */
export function isStaffPath(pathname) {
  const p = pathname || '';
  return isDashboardPath(p) || STAFF_EXTRA.some((pre) => under(p, pre));
}

/**
 * Where a page sits on the way to a booking: 0 the listing (Home's list or
 * /book-malayali-psychologists), 1 a therapist's profile, 2 booking; null for
 * every other page.
 */
export function bookingDepth(pathname) {
  const p = pathname || '';
  if (p === '/' || under(p, '/book-malayali-psychologists')) return 0;
  if (p.startsWith('/service-page/')) return 1;
  if (p.startsWith('/book/')) return 2;
  return null;
}

/**
 * The move from `from` to `to`: 'forward', 'back', 'fade' or null (see above).
 * @param {string|null} from the page shown before (null on the first load)
 * @param {string} to the page now shown
 */
export function pageNavDirection(from, to) {
  if (from == null || to == null || from === to) return null;
  if (isStaffPath(from) || isStaffPath(to)) return null;
  const a = bookingDepth(from);
  const b = bookingDepth(to);
  if (a != null && b != null && a !== b) return b > a ? 'forward' : 'back';
  return 'fade';
}
