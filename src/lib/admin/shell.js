/**
 * The admin shell's decisions, kept apart from React so they can be tested
 * (admin redesign S1.2). AdminShell (src/components/admin/AdminShell.jsx) reads
 * these; the nav itself is in ./nav.js.
 */
import { dashboardFor } from '@/lib/staffRoles';
import { matchNavTitle, matchHiddenRoute } from './nav';

/** Who may open each area. /admin is shared; /superadmin is Finance, Psychologist and its CMS. */
export const AREA_ROLES = {
  admin: ['admin', 'superadmin'],
  superadmin: ['superadmin'],
};

/**
 * Whether the shell may show its pages yet.
 * Returns { status: 'loading' } while auth loads, { status: 'redirect', to }
 * for someone who may not be here, and { status: 'allow' } otherwise.
 * - Signed out: to the home page, which has the sign-in.
 * - Signed in with another role: to that role's own dashboard, or home.
 */
export function shellAccess({ isLoading, isAuthenticated, role, area = 'admin' }) {
  if (isLoading) return { status: 'loading' };
  if (!isAuthenticated) return { status: 'redirect', to: '/' };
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
 * post at /new, Event pages at /create.
 */
export function isCmsEditorPath(pathname) {
  const path = pathname || '';
  return /^\/admin\/site-pages\/[^/]+$/.test(path)
    || /^\/admin\/(counselling|blogs|careers|events-cms)\/(create|new|[^/]+\/edit)$/.test(path);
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
  return { title: 'Admin', group: null, href: null };
}
