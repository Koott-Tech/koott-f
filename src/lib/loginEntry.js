/**
 * Where a sign-in link lands (story 3.4, requirement 8; design decision L2).
 *
 *   /login[?next=…]            the full-page login, for direct links
 *   /<page>?login=1[&next=…]   inside Koott: the login sheet opens over the page,
 *                              as it always has (SiteHeader, Home, KoottHeader)
 *                              as the first Koott page in the tab (a fresh visit:
 *                              /staff-login, /tasks/open and signed-out
 *                              dashboards send people here): the full page,
 *                              /login with the same `next`
 *
 * "First Koott page in the tab" is lib/clientJourney's hasInAppHistory: the
 * Navigation API's canGoBack (this site's entries only), else a same-site
 * referrer. The check runs before the first paint, from the inline <head>
 * script `loginEntryScript()` (app/layout.js), so a fresh visit never shows the
 * page under it or Home's splash. A move inside the app to `?login=1` is never
 * a fresh visit, so it keeps opening the sheet.
 *
 * After signing in on /login: staff go to their dashboard (or `next` when it is
 * theirs, lib/staffRoles staffDestination, as today); anyone else goes to `next`
 * when it is a Koott page (lib/returnUrl), else Home.
 */

import { hasInAppHistory } from './clientJourney';
import { safeReturnPath } from './returnUrl';
import { staffDestination } from './staffRoles';

export const LOGIN_PATH = '/login';

/** The full-page login, keeping `next` (checked on arrival, not here). */
export const loginPageHref = (next) => (next ? `${LOGIN_PATH}?next=${encodeURIComponent(next)}` : LOGIN_PATH);

/**
 * Where a page load with this `search` should go instead, or null to stay.
 * @param {{ search?: string, hasHistory?: boolean }} o
 * @returns {string | null}
 */
export function freshLoginTarget({ search = '', hasHistory = false } = {}) {
  if (hasHistory) return null;
  let params;
  try {
    params = new URLSearchParams(search);
  } catch {
    return null;
  }
  if (params.get('login') !== '1') return null;
  return loginPageHref(params.get('next') || '');
}

/**
 * The inline <head> script: the same rule as freshLoginTarget and
 * hasInAppHistory, run before anything paints. Not on /login itself.
 */
export function loginEntryScript() {
  return `(function(){try{if(location.pathname===${JSON.stringify(LOGIN_PATH)})return;var q=new URLSearchParams(location.search);if(q.get('login')!=='1')return;var n=window.navigation,h=false;if(n&&typeof n.canGoBack==='boolean'){h=n.canGoBack;}else{try{h=!!document.referrer&&new URL(document.referrer).origin===location.origin;}catch(e){h=false;}}if(h)return;var x=q.get('next')||'';window.__koottToLogin=true;location.replace(${JSON.stringify(LOGIN_PATH)}+(x?'?next='+encodeURIComponent(x):''));}catch(e){}})();`;
}

/** Back on /login: 'back' when there is a Koott page behind it in this tab, else Home. */
export const loginBackTarget = (win) => (hasInAppHistory(win) ? 'back' : '/');

/**
 * Where to go once signed in on /login.
 * @param {{ role?: string, next?: string | null, origin?: string }} o
 * @returns {{ path: string, staff: boolean }}
 */
export function afterLoginPath({ role, next, origin } = {}) {
  const staff = staffDestination(role, { next: next || null, origin });
  if (staff) return { path: staff, staff: true };
  const path = safeReturnPath(next || '', origin);
  // Never back to the login itself.
  if (!path || path === LOGIN_PATH || path.startsWith(`${LOGIN_PATH}?`) || path.startsWith(`${LOGIN_PATH}/`)) {
    return { path: '/', staff: false };
  }
  return { path, staff: false };
}
