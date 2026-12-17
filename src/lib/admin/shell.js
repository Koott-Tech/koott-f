/**
 * The admin shell's decisions, kept apart from React so they can be tested
 * (admin redesign S1.2). AdminShell (src/components/admin/AdminShell.jsx) reads
 * these; the nav itself is in ./nav.js.
 */
import { PORTAL_ROLES, dashboardFor, signInUrl } from '@/lib/staffRoles';
import { matchNavTitle, matchHiddenRoute } from './nav';

/**
 * Who may open an area (a portal: 'admin', 'finance', …): PORTAL_ROLES in
 * lib/staffRoles, the one list src/proxy.js checks on the server too (story
 * 16.1). An unknown area is treated as /admin.
 */
export const areaRoles = (area) => PORTAL_ROLES[`/${area}`] || PORTAL_ROLES['/admin'];

/**
 * Whether the shell may show its pages yet.
 * Returns { status: 'loading' } while auth loads, { status: 'redirect', to }
 * for someone who may not be here, and { status: 'allow' } otherwise.
 * - Signed out (the proxy normally sends them to /staff-login first): the
 *   site's Log In popup, coming back to the page afterwards
 *   (signInUrl(pathname)), for every area.
 * - Signed in with another role: to that role's own dashboard, or home; never
 *   back to the area that just turned them away.
 */
export function shellAccess({ isLoading, isAuthenticated, role, area = 'admin', pathname = '' }) {
  if (isLoading) return { status: 'loading' };
  const portal = PORTAL_ROLES[`/${area}`] ? `/${area}` : '/admin';
  if (!isAuthenticated) return { status: 'redirect', to: signInUrl(pathname || portal) };
  if (!areaRoles(area).includes(role)) {
    const home = dashboardFor(role);
    const refused = (path) => path === portal || path.startsWith(`${portal}/`);
    return { status: 'redirect', to: home && !refused(home) ? home : '/' };
  }
  return { status: 'allow' };
}

/**
 * The CMS editors are two-panel already (the form on the left, a live preview
 * of the real page on the right), so the shell folds its side menu away when
 * one opens and puts it back on the way out. Blogs and Careers open a new
 * post at /new, Event pages at /create; /marketing has the Blogs and Event
 * pages editors too.
 */
export function isCmsEditorPath(pathname) {
  const path = pathname || '';
  return /^\/admin\/site-pages\/[^/]+$/.test(path)
    || /^\/admin\/(counselling|blogs|careers|events-cms)\/(create|new|[^/]+\/edit)$/.test(path)
    || /^\/marketing\/(blogs|events-cms)\/(create|new|[^/]+\/edit)$/.test(path);
}

/**
 * The top bar's title for a path: the nav item that owns it and its group
 * (matchNavTitle, so titleRoles count),
 * else a hidden route (the kit pages, Blog review). Anything else (an
 * unknown address) gets its portal's name (PORTAL_TITLES).
 */
export function pageTitleFor(pathname, role) {
  const hit = matchNavTitle(pathname, role);
  if (hit) return { title: hit.item.label, group: hit.group, href: hit.item.href };
  const hidden = matchHiddenRoute(pathname, role);
  if (hidden) return { title: hidden.label, group: hidden.group ?? null, href: hidden.href };
  const portal = (pathname || '').split('/')[1];
  return { title: PORTAL_TITLES[portal] || 'Admin', group: null, href: null };
}

/**
 * The top bar's title on a page no menu item owns (an unknown address), by
 * portal: the names the old layouts showed in their bars.
 */
export const PORTAL_TITLES = {
  admin: 'Admin',
  superadmin: 'Admin',
  marketing: 'Marketing',
  finance: 'Finance',
  hr: 'HR',
  operations: 'Operations',
  staff: 'Tasks',
  psychologist: 'Psychologist',
};

/**
 * The param of each portal's catch-all (`app/<portal>/[...unknownAddress]/page.js`,
 * story 16.1 requirement 6): an address the portal has no page for. On it
 * AdminShell calls notFound() on the server (NotFoundOnServer), so the answer is
 * a 404 even though the page itself waits for the confirmed role.
 */
export const UNKNOWN_ADDRESS_PARAM = 'unknownAddress';

/** True on a portal's catch-all route (useParams() from next/navigation). */
export const isUnknownAddress = (params) => Boolean(params && params[UNKNOWN_ADDRESS_PARAM]);
