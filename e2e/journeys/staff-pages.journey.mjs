// Staff pages are refused on the koott-f server (story 10.3, requirement 3; SF-04,
// AD-12), on a production build and the mock backend. src/proxy.js asks koott-b
// (the mock's GET /auth/profile, served to the Next server by mock/server.mjs) who
// the `koott_session` cookie belongs to, before any of the page is sent:
//   - no cookie → /staff-login?next=<page> (and on to the Log In popup);
//   - a client's cookie on /admin, with userData in storage edited to "admin" (the
//     story's DevTools check) → /, and no admin markup arrives;
//   - an admin's cookie → the admin page, as before;
//   - a cookie of another staff role with userData edited to "admin" → the portal
//     the cookie allows, and its menu shows the role koott-b returned (since story
//     16.1 every portal is in the one shell, with the role's own menu from nav.js).

import { expect, test } from '@playwright/test';
import { SESSION_COOKIE, sessionToken } from '../support/mock/session.mjs';
import { USERS, signIn } from '../support/mockBackend.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';


/** Edit the stored profile's role, as someone could in DevTools (after signIn() wrote it). */
const tamperStoredRole = (page, role) => page.addInitScript((r) => {
  const u = JSON.parse(localStorage.getItem('userData') || '{}');
  localStorage.setItem('userData', JSON.stringify({ ...u, role: r }));
}, role);

/** Hold the browser's GET /auth/profile for `ms`, so a menu drawn from storage would show first. */
const slowBrowserProfile = (page, ms = 1500) => page.route(/\/api\/auth\/profile$/, async (route) => {
  await new Promise((r) => { setTimeout(r, ms); });
  await route.fallback();
});

/** A redirect's target as path and query (Next may answer it absolute). */
const locationOf = (res) => {
  const u = new URL(res.headers().location, 'http://app.invalid');
  return `${u.pathname}${u.search}`;
};

/** The first answer of a page.goto chain (the redirect, when there was one). */
const firstAnswer = async (res) => {
  let req = res.request();
  while (req.redirectedFrom()) req = req.redirectedFrom();
  return req.response();
};

test.describe('the server checks staff pages', () => {
  test('no session cookie: /staff-login?next=<page>, before any of the page', async ({ page, baseURL, request }) => {
    const { api } = await startJourney(page, { baseURL });

    await test.step('the server answers a redirect, not the page', async () => {
      const res = await request.get('/admin/bookings?tab=today', { maxRedirects: 0 });
      expect(res.status()).toBe(307);
      expect(locationOf(res)).toBe(`/staff-login?next=${encodeURIComponent('/admin/bookings?tab=today')}`);
      expect(res.headers()['cache-control']).toBe('private, no-store');
      expect(await res.text()).not.toContain('admin-main');
    });

    // Story 3.4: a fresh tab lands on the full-page login (/staff-login still sends
    // people to /?login=1; as the first Koott page in the tab that shows /login).
    await test.step('in the browser it ends on the full-page login, keeping the page for after', async () => {
      await page.goto('/admin/bookings');
      await expect(page).toHaveURL(`${baseURL}/login?next=${encodeURIComponent('/admin/bookings')}`);
      await expect(page.getByRole('heading', { name: 'Enter your WhatsApp number' })).toBeVisible();
      await expect.poll(() => page.evaluate(() => sessionStorage.getItem('koott_signin_next'))).toBe('/admin/bookings');
    });

    await test.step('every portal is checked; the public pages and /staff-login are not', async () => {
      for (const path of ['/superadmin/nope', '/finance', '/finance/targets', '/hr', '/marketing', '/operations', '/psychologist', '/psychologist/sessions', '/staff', '/tasks/open?id=t1', '/tasks/nope']) {
        const res = await request.get(path, { maxRedirects: 0 });
        expect(res.status(), path).toBe(307);
        expect(locationOf(res), path).toBe(`/staff-login?next=${encodeURIComponent(path)}`);
      }
      // Story 16.1 (K1): the superadmin's old Finance and Psychologist URLs are a
      // next.config.mjs redirect (308 since U1) to the portal page, which runs before src/proxy.js;
      // the portal page itself is then checked as above.
      for (const [path, to] of [['/superadmin/finance', '/finance'], ['/superadmin/psychologist/sessions?x=1', '/psychologist/sessions?x=1']]) {
        const res = await request.get(path, { maxRedirects: 0 });
        expect(res.status(), path).toBe(308);
        expect(locationOf(res), path).toBe(to);
        const next = await request.get(to, { maxRedirects: 0 });
        expect(next.status(), to).toBe(307);
        expect(locationOf(next), to).toBe(`/staff-login?next=${encodeURIComponent(to)}`);
        expect(await next.text(), to).not.toContain('admin-main');
      }
      for (const path of ['/', '/staff-login', '/marketing/login']) {
        expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(200);
      }
    });

    expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
  });

  test('a client session on /admin, userData edited to "admin": redirected home, no admin markup', async ({ page, baseURL, request }) => {
    await test.step('the server reads the role from koott-b (client) and redirects', async () => {
      const res = await request.get('/admin', {
        maxRedirects: 0,
        headers: { cookie: `${SESSION_COOKIE}=${sessionToken(USERS.client)}` },
      });
      expect(res.status()).toBe(307);
      expect(locationOf(res)).toBe('/');
      expect(await res.text()).not.toContain('admin-main');
    });

    const { api } = await startJourney(page, { baseURL, signedIn: true });
    await tamperStoredRole(page, 'admin');
    await test.step('in the browser: the first answer is the redirect; the page is Home', async () => {
      const res = await page.goto('/admin');
      const first = await firstAnswer(res);
      expect(first.status()).toBe(307);
      expect(first.url()).toBe(`${baseURL}/admin`);
      await expect(page).toHaveURL(`${baseURL}/`);
      await expect(page.getByRole('button', { name: 'My sessions', exact: true })).toBeVisible();
      await expect(page.locator('#admin-main')).toHaveCount(0);
      // The stored profile is put right from koott-b's answer.
      await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('userData')).role)).toBe('client');
    });
    expect(api.requests.filter((r) => r.path.startsWith('/admin/')), 'no admin API call').toEqual([]);
    expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
  });

  test('an admin session gets the admin page, as before', async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const { api } = await startJourney(page, { baseURL });
    await signIn(page, 'admin');
    const res = await page.goto('/admin/coupons');
    expect(res.status()).toBe(200);
    expect(res.request().redirectedFrom()).toBeNull();
    await expect(page).toHaveURL(`${baseURL}/admin/coupons`);
    await expect(page.getByRole('complementary', { name: 'Side menu' }).getByRole('navigation', { name: 'Admin' })).toBeVisible();
    expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
  });

  test('userData edited to "admin" on an operations session: the menu shows Operations', async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const { api } = await startJourney(page, { baseURL });
    await signIn(page, 'operations');
    await tamperStoredRole(page, 'admin');
    await slowBrowserProfile(page);

    const res = await page.goto('/operations');
    expect(res.request().redirectedFrom()).toBeNull();
    // Every portal is in the one staff shell since story 16.1: its side menu is
    // the role's own (nav.js), and the account menu names the role.
    const sidebar = page.getByRole('complementary', { name: 'Side menu' });
    // The first menu drawn already carries koott-b's role: the Operations menu.
    await expect(sidebar.getByRole('link', { name: 'Today', exact: true })).toBeVisible();
    await expect(sidebar.getByRole('link', { name: 'Leads', exact: true })).toHaveAttribute('href', '/operations/leads');
    await expect(sidebar.getByRole('link', { name: 'Client timeline', exact: true })).toBeVisible();
    // Never the admin menu, nor anything saying Admin.
    await expect(sidebar.getByRole('link', { name: 'Home', exact: true })).toHaveCount(0);
    await expect(sidebar.getByText('Daily work')).toHaveCount(0);
    expect(await sidebar.innerText()).not.toMatch(/\bAdmin\b/);
    await expect(sidebar.getByRole('link', { name: 'Admin panel' })).toHaveCount(0);
    // The shell's admin-only calls are never made (the Today page's own call to
    // /admin/sessions/all is the page's, as before).
    expect(api.requests.filter((r) => /^\/admin\/(nav-counts|inbox|search)/.test(r.path)), 'admin-only shell calls').toEqual([]);
    await page.getByRole('button', { name: 'Account menu' }).click();
    const account = page.getByRole('dialog', { name: 'Account' }).or(page.getByLabel('Account', { exact: true }));
    await expect(account.getByText('Operations', { exact: true })).toBeVisible();
    await expect(account.getByText('Admin', { exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('userData')).role)).toBe('operations');
    expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
  });

  test('userData edited to "admin" on a marketing session: the marketing menu, no admin-only calls', async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const { api } = await startJourney(page, { baseURL });
    await signIn(page, 'marketing');
    await tamperStoredRole(page, 'admin');
    await slowBrowserProfile(page);

    const res = await page.goto('/marketing/tasks');
    expect(res.request().redirectedFrom()).toBeNull();
    const menu = page.getByRole('complementary', { name: 'Side menu' });
    await expect(menu.getByRole('navigation')).toBeVisible();
    // The first menu drawn is the marketing one: admins' groups never show, and the
    // admin-only counts are never asked for.
    expect(await menu.getByText('Daily work').count()).toBe(0);
    expect(api.requests.filter((r) => r.path === '/admin/nav-counts'), 'admin-only nav counts').toEqual([]);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('userData')).role)).toBe('marketing');
    expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
  });
});
