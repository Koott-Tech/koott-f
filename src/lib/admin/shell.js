/**
 * The admin shell's decisions, kept apart from React so they can be tested
 * (admin redesign S1.2). AdminShell (src/components/admin/AdminShell.jsx) reads
 * these; the nav itself is in ./nav.js.
 */
import { dashboardFor, signInUrl } from '@/lib/staffRoles';
import { matchNavTitle, matchHiddenRoute } from './nav';

/**
 * Who may open each area. /admin is shared; /superadmin is Finance,
 * Psychologist and its CMS; /marketing is the marketing dashboard, which
 * admins and superadmins may open too (the API allows the same three roles).
 */
export const AREA_ROLES = {
  admin: ['admin', 'superadmin'],
  superadmin: ['superadmin'],
  marketing: ['marketing', 'admin', 'superadmin'],
};

/**
 * Whether the shell may show its pages yet.
 * Returns { status: 'loading' } while auth loads, { status: 'redirect', to }
 * for someone who may not be here, and { status: 'allow' } otherwise.
 * - Signed out: to the home page, which has the sign-in. /marketing opens
 *   the sign-in popup there and comes back to the page afterwards
 *   (signInUrl(pathname)), as it did before the shell.
 * - Signed in with another role: to that role's own dashboard, or home.
 */
export function shellAccess({ isLoading, isAuthenticated, role, area = 'admin', pathname = '' }) {
  if (isLoading) return { status: 'loading' };
  if (!isAuthenticated) return { status: 'redirect', to: area === 'marketing' ? signInUrl(pathname || '/marketing') : '/' };
  const roles = AREA_ROLES[area] || AREA_ROLES.admin;
  if (!roles.includes(role)) {
    const home = dashboardFor(role);
    // Never send someone back to the area that just turned them away.
    const to = home && !home.startsWith(`/${area}`) ? home : '/';
    return { status: 'redirect', to };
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
 * else a hidden route (the kit pages). Anything else (an old URL) gets a
 * plain fallback.
 */
export function pageTitleFor(pathname, role) {
  const hit = matchNavTitle(pathname, role);
  if (hit) return { title: hit.item.label, group: hit.group, href: hit.item.href };
  const hidden = matchHiddenRoute(pathname, role);
  if (hidden) return { title: hidden.label, group: hidden.group ?? null, href: hidden.href };
  const fallback = /^\/marketing(\/|$)/.test(pathname || '') ? 'Marketing' : 'Admin';
  return { title: fallback, group: null, href: null };
}
