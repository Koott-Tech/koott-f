/**
 * Staff roles and their dashboards — "Koott dashboards and tasks plan".
 * One email, one role, one dashboard. Mirrors backend utils/staffRoles.js.
 */
import { safeReturnPath } from './returnUrl';

export const DASHBOARD_BY_ROLE = {
  superadmin: '/superadmin',
  admin: '/admin',
  operations: '/operations',
  hr: '/hr',
  marketing: '/marketing',
  finance: '/finance',
  staff: '/staff',
  psychologist: '/psychologist',
};

export const ROLE_LABEL = {
  superadmin: 'Superadmin', admin: 'Admin', operations: 'Operations', hr: 'HR', marketing: 'Marketing',
  finance: 'Finance', staff: 'Staff', psychologist: 'Therapist', client: 'Client',
};

/** Where each dashboard keeps its Tasks page. */
export const TASKS_PATH_BY_ROLE = {
  superadmin: '/superadmin/tasks', admin: '/admin/tasks', operations: '/operations/tasks', hr: '/hr/tasks',
  marketing: '/marketing/tasks', finance: '/finance/tasks',
  staff: '/staff', psychologist: '/psychologist/tasks',
};

export const ADMIN_ROLES = ['admin', 'superadmin'];
export const isAdminRole = (role) => ADMIN_ROLES.includes(role);
export const dashboardFor = (role) => DASHBOARD_BY_ROLE[role] || null;

/** The site's sign-in (the Log In popup on the home page); ?next= returns there afterwards. */
export const signInUrl = (next) => `/?login=1${next ? `&next=${encodeURIComponent(next)}` : ''}`;

/**
 * Where a staff member / therapist goes after signing in: their dashboard, or the page in
 * ?next= when it belongs to their role (admins: any page). Same site only, by the one
 * check every sign-in return address goes through (lib/returnUrl safeReturnPath).
 *
 * In the browser ?next= is read from the address (or kept by the header when it opened
 * the sign-in popup). `from` gives it instead ({ next, origin }), as the server's staff
 * page check does (src/proxy.js, story 10.3): `{ next: null }` is the role's own home.
 * @param {string} role
 * @param {{ next?: string | null, origin?: string }} [from]
 * @returns {string | null} null for a role with no dashboard (a client)
 */
export function staffDestination(role, from) {
  const home = dashboardFor(role);
  if (!home) return null;
  try {
    let raw = from ? from.next : null;
    if (!from) {
      // ?next= on the address, or kept by the header when it opened the sign-in popup
      raw = new URLSearchParams(window.location.search).get('next');
      try {
        if (!raw) raw = sessionStorage.getItem('koott_signin_next');
        sessionStorage.removeItem('koott_signin_next');
      } catch (_) { /* storage blocked */ }
    }
    const adminish = role === 'admin' || role === 'superadmin';
    const next = safeReturnPath(raw, from?.origin);
    if (next && (next === home || next.startsWith(`${home}/`) || next.startsWith('/tasks/open') || adminish)) return next;
  } catch (_) { /* no window */ }
  return home;
}

/**
 * Who may open each staff portal, by its first path segment (story 10.3, SF-04): the
 * Next server refuses everyone else before any of the page is sent (src/proxy.js), with
 * the role koott-b reads from the account. The same roles the portals' own shells let in
 * (lib/admin/shell AREA_ROLES, DashboardShell, the finance and therapist layouts, which
 * let a superadmin in through hasRole) and koott-b's routes allow.
 */
const ALL_STAFF = Object.keys(DASHBOARD_BY_ROLE);
export const PORTAL_ROLES = {
  '/admin': ['admin', 'superadmin'],
  '/superadmin': ['superadmin'],
  '/finance': ['finance', 'admin', 'superadmin'],
  '/hr': ['hr', 'admin', 'superadmin'],
  '/marketing': ['marketing', 'admin', 'superadmin'],
  '/operations': ['operations', 'admin', 'superadmin'],
  '/psychologist': ['psychologist', 'superadmin'],
  '/staff': ['staff', 'admin', 'superadmin'],
  // The task e-mails' link (/tasks/open): every staff role, to its own Tasks page.
  '/tasks': ALL_STAFF,
};

/** Pages under a portal prefix that anyone may open (the marketing team's old sign-in). */
const OPEN_PAGES = ['/marketing/login'];

/** The staff portal a path belongs to ('/admin' …), or null for every other page. */
export function staffPortalOf(pathname) {
  const p = pathname || '';
  if (OPEN_PAGES.some((open) => p === open || p.startsWith(`${open}/`))) return null;
  return Object.keys(PORTAL_ROLES).find((pre) => p === pre || p.startsWith(`${pre}/`)) || null;
}

/** May this role open this portal? */
export const mayOpenPortal = (role, portal) => Boolean(role) && (PORTAL_ROLES[portal] || []).includes(role);

/** Staff dashboards that should not show the public site header/footer. */
export const DASHBOARD_PREFIXES = ['/admin', '/superadmin', '/finance', '/psychologist', '/marketing', '/operations', '/hr', '/staff'];

/** Is this a staff dashboard page (or the staff login)? Then the public header, footer and WhatsApp button stay away. */
export function isDashboardPath(pathname) {
  const p = pathname || '';
  if (p === '/staff-login' || p.startsWith('/marketing/login')) return true;
  return DASHBOARD_PREFIXES.some((pre) => p === pre || p.startsWith(`${pre}/`));
}
