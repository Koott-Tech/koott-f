// Story 8.1, criteria 5 to 8 and 10, on a running build: what each address answers, asked by
// its Host header; and a client who signs in on the portal and leaves it for a public page.
import { readFileSync } from 'node:fs';
import http from 'node:http';
import { expect, test } from '@playwright/test';
import { skipSplashAndConsent } from '../gate/capture.mjs';
import { installMockBackend } from '../support/mock/browser.mjs';
import { FIXED_NOW_MS } from '../support/mock/clock.mjs';
import { LOGIN_CODE, LOGIN_PHONE } from '../support/mock/fixtures/auth.mjs';
import { SESSION_COOKIE, sessionToken } from '../support/mock/session.mjs';
import { USERS, signIn } from '../support/mockBackend.mjs';
import { MAIN, PORT, PORTAL, SITE_CALL_SECRET } from './sites.mjs';
import { watch } from './watch.mjs';

const ROWS = JSON.parse(readFileSync(new URL('../old-addresses/addresses.json', import.meta.url), 'utf8'));
const STAFF = /^\/(admin|superadmin|finance|hr|marketing|operations|psychologist|staff|tasks)(\/|$)/;
/** What opens on the portal address; every other page is on the main one. */
const PORTAL_PAGE = /^\/(admin|superadmin|finance|hr|marketing|operations|psychologist|staff|tasks|staff-login|login|auth|profile|payment|assessments|api|health|.+\.(txt|png|ico|svg|pdf))(\/|$)/;
const nameOf = (site) => new URL(site.site).hostname;
const as = (role) => ({ cookie: `${SESSION_COOKIE}=${sessionToken(USERS[role])}` });

/** GET `path` on this computer as the address `host`; its answer, not followed. */
function ask(host, path, headers = {}) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: PORT, path, headers: { host: host.includes(':') ? host : `${host}:${PORT}`, ...headers } }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, location: res.headers.location, body: Buffer.concat(parts).toString() }));
    }).on('error', reject);
  });
}

/** Follow an address to its end: { steps: [address after each redirect], status, at }. */
async function follow(host, path) {
  let url = new URL(path, `http://${host}:${PORT}`);
  const steps = [];
  for (;;) {
    const res = await ask(url.hostname, url.pathname + url.search, STAFF.test(url.pathname) ? as('superadmin') : {});
    if (![301, 302, 303, 307, 308].includes(res.status) || steps.length > 5) return { steps, status: res.status, at: url };
    url = new URL(res.location, url);
    steps.push({ status: res.status, to: url.href });
  }
}

test('criterion 5: a name outside the list is a plain 404, whatever a proxy says; the health check answers', async () => {
  for (const host of ['evil.example', 'x.mykoott.localhost', 'www.koott.localhost.evil.example', '127.0.0.1', '10.0.0.7']) {
    for (const path of ['/', '/login', '/admin', '/blog', '/robots.txt', '/logo.png', '/api/images/static-files/e2e.png']) {
      const res = await ask(host, path, { 'x-forwarded-host': nameOf(PORTAL), ...as('superadmin') });
      expect([host, path, res.status, res.body, res.location]).toEqual([host, path, 404, 'Not found', undefined]);
    }
    expect((await ask(host, '/health')).status).toBe(200);
  }
});

test('criterion 5: a ready-made page is the same file on both; criterion 10: every page with the API of its own address', async () => {
  const READY = ['/assessments', '/assessments/big-five', '/assessments/dass-21'];
  // Drawn per request, so that no visitor's address is kept in them.
  const DRAWN = ['/login', '/profile', '/profile/sessions', '/staff-login', '/payment/success'];
  for (const path of [...READY, ...DRAWN]) {
    const [main, portal] = [await ask(nameOf(MAIN), path), await ask(nameOf(PORTAL), path)];
    const ready = READY.includes(path) ? '1' : undefined;
    expect([path, main.status, portal.status, main.headers['x-nextjs-prerender']?.[0], portal.headers['x-nextjs-prerender']?.[0]]).toEqual([path, 200, 200, ready, ready]);
    if (ready) expect(portal.body === main.body, `${path}: the same file`).toBe(true);
    else for (const res of [main, portal]) expect(res.headers['cache-control'], path).toContain('no-store');
    for (const [here, other, res] of [[MAIN, PORTAL, main], [PORTAL, MAIN, portal]]) {
      const connect = res.headers['content-security-policy-report-only'].match(/connect-src [^;]*/)[0].split(' ');
      expect(connect).toContain(here.api);
      expect(connect).not.toContain(other.api);
    }
  }
});

test('criterion 5: koott-b is told the address by the server, not by the visitor', async () => {
  for (const site of [MAIN, PORTAL]) {
    const res = await ask(nameOf(site), '/hr', { ...as('hr'), 'x-koott-site': 'http://evil.example', 'x-koott-site-key': 'guess', 'x-forwarded-host': 'evil.example' });
    expect(res.status).toBe(200);
    // The other tests ask for other roles at the same time.
    const calls = (await (await fetch('http://127.0.0.1:5999/__requests?path=/auth/profile')).json()).filter((c) => c.headers.cookie === as('hr').cookie);
    expect(calls.at(-1).headers).toMatchObject({ 'x-koott-site': site.site, 'x-koott-site-key': SITE_CALL_SECRET });
    expect(calls.at(-1).headers).not.toHaveProperty('x-forwarded-host');
    expect(res.body).not.toContain(SITE_CALL_SECRET);
  }
});

test('criterion 5: pictures, plain and resized, open on both', async () => {
  for (const site of [MAIN, PORTAL]) {
    // Resizing, Next asks itself for the picture, with no name of an address.
    for (const path of ['/api/images/static-files/e2e.png', '/_next/image?url=%2Fapi%2Fimages%2Fstatic-files%2Fe2e.png&w=64&q=75', '/logo.png']) {
      const res = await ask(nameOf(site), path);
      expect([path, res.status, res.headers['content-type'].split('/')[0]]).toEqual([path, 200, 'image']);
    }
  }
});

test('criterion 6: a payment comes back to the address it was made on', async () => {
  for (const site of [MAIN, PORTAL]) {
    const res = await ask(nameOf(site), '/api/payment/result?status=failed&razorpay_order_id=order_made_up');
    expect(res.location).toBe(`${site.site}/payment/failure?razorpay_order_id=order_made_up`);
  }
});

test('criterion 7: every old address on the portal, with and without a query, ends on a page', async () => {
  test.setTimeout(600_000);
  const count = {};
  const wrong = [];
  const dropped = [];
  for (const row of ROWS.filter((r) => !r.method && r.expect !== 302)) {
    for (const query of ['', 'from=mail&x=1']) {
      const path = query ? `${row.path}${row.path.includes('?') ? '&' : '?'}${query}` : row.path;
      const end = await follow(nameOf(PORTAL), path);
      const kind = `${end.steps.length} redirects, ${end.status} on ${end.at.hostname === nameOf(PORTAL) ? 'the portal' : 'the main address'}`;
      count[kind] = (count[kind] || 0) + 1;
      const most = row.to ? 2 : 1;
      // Two pages drop the query on the main address too (an old therapist link with no therapist, and
      // one renamed by koott-b's record); the portal must lose nothing more.
      const kept = (url) => [...new URLSearchParams(query)].every(([k, v]) => url.searchParams.get(k) === v);
      const lost = !kept(end.at) && kept((await follow(nameOf(MAIN), path)).at);
      if (!kept(end.at)) dropped.push(path);
      if (end.status !== 200 || end.steps.length > most || lost || (end.at.hostname === nameOf(PORTAL)) !== PORTAL_PAGE.test(end.at.pathname)) wrong.push(`${path} → ${end.steps.map((s) => `${s.status} ${s.to}`).join(' → ')} → ${end.status}${lost ? ' (query lost)' : ''}`);
    }
  }
  console.log('old addresses on the portal:', JSON.stringify(count), 'query dropped as on the main address:', dropped.join(' '));
  expect(wrong).toEqual([]);
});

test('criterion 7: koott.in and www.mykoott.com are one permanent redirect to the same page', async () => {
  for (const [host, path, to] of [
    ['koott.localhost', '/blog?x=1', `${MAIN.site}/blog?x=1`],
    ['koott.localhost', '/', `${MAIN.site}/`],
    ['www.mykoott.localhost', '/admin/bookings?x=1', `${PORTAL.site}/admin/bookings?x=1`],
    ['www.mykoott.localhost', '/', `${PORTAL.site}/`],
    ['www.mykoott.localhost', '/blog', `${MAIN.site}/blog`],
  ]) {
    const res = await ask(host, path);
    expect([host, path, res.status, res.location.replace(/\/$/, '')]).toEqual([host, path, 308, to.replace(/\/$/, '')]);
  }
});

test('criterion 8: search engines are kept off the portal and see no change on the main address', async () => {
  for (const path of ['/login', '/admin', '/profile', '/logo.png', '/api/portal/robots']) {
    expect((await ask(nameOf(PORTAL), path, as('superadmin'))).headers['x-robots-tag'], path).toMatch(/noindex/);
  }
  const robots = await ask(nameOf(PORTAL), '/robots.txt');
  expect([robots.status, robots.body]).toEqual([200, 'User-Agent: *\nAllow: /\nDisallow: /api/\n']);
  expect((await ask(nameOf(PORTAL), '/sitemap.xml')).location).toBe(`${MAIN.site}/sitemap.xml`);
  expect((await ask(nameOf(MAIN), '/robots.txt')).body).toContain('Sitemap: https://www.koott.in/sitemap.xml');
  const home = await ask(nameOf(MAIN), '/');
  expect(home.status).toBe(200);
  expect(home.headers['x-robots-tag']).toBeUndefined();
  expect((await ask(nameOf(MAIN), '/blog')).body).toContain(`<link rel="canonical" href="${MAIN.site}/blog"`);
});

test('criteria 6 and 9: a client signs in on the portal, stays on it, and leaves it for a public page without an error', async ({ page, context, baseURL }) => {
  process.env.E2E_COOKIE_DOMAIN = PORTAL.cookie;
  const seen = { apis: new Set(), blocked: [], errors: [], policy: [] };
  await watch(context, seen);
  await page.clock.install({ time: FIXED_NOW_MS });
  await skipSplashAndConsent(page);
  await installMockBackend(page, { appOrigin: [MAIN.site, PORTAL.site] });

  await page.goto('/profile/sessions?from=mail');
  // Signed out, an account page sends people to `/`, which is /login here.
  await expect(page).toHaveURL(`${baseURL}/login`);
  // Typed again until the page's own script has taken the field over.
  await expect(async () => {
    await page.getByRole('textbox', { name: /WhatsApp number/ }).fill('');
    await page.getByRole('textbox', { name: /WhatsApp number/ }).fill(LOGIN_PHONE);
    await expect(page.getByRole('button', { name: 'Continue' })).toBeEnabled({ timeout: 1_000 });
  }).toPass();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('textbox', { name: 'Digit 1 of 6' }).pressSequentially(LOGIN_CODE);
  await expect(page).toHaveURL(`${baseURL}/profile`);
  await page.goto('/profile/sessions');
  await expect(page.getByRole('heading', { name: 'My sessions', level: 1 })).toBeVisible();
  expect((await context.cookies()).find((c) => c.name === SESSION_COOKIE)).toMatchObject({ domain: `.${PORTAL.cookie}`, httpOnly: true });
  expect([...seen.apis]).toEqual([PORTAL.api]);

  await page.locator('a[href="/blog"]:visible').first().click();
  await expect(page).toHaveURL(`${MAIN.site}/blog`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect({ ...seen, apis: [] }).toEqual({ apis: [], blocked: [], errors: [], policy: [] });
});

test('criterion 6: the portal\'s own address opens the start page of who is signed in', async ({ page, context }) => {
  process.env.E2E_COOKIE_DOMAIN = PORTAL.cookie;
  await installMockBackend(page, { appOrigin: [MAIN.site, PORTAL.site] });
  await page.goto('/');
  await expect(page).toHaveURL(`${PORTAL.site}/login`);
  await signIn(context, 'finance');
  await page.goto('/');
  await expect(page).toHaveURL(`${PORTAL.site}/finance`);
});
