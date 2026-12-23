// Google sign-in without Supabase in between, as a person meets it (story 4.1, criteria 6 to
// 9), from the test page /dev/google-sign-in: no other page has the button.

import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { FIXED_NOW_MS } from '../support/mock/clock.mjs';
import { installMockBackend } from '../support/mock/browser.mjs';
import { USERS, signIn } from '../support/mockBackend.mjs';
import { skipSplashAndConsent } from '../gate/capture.mjs';
import { unexpectedMisses } from '../journeys/support/journey.mjs';
import { posthogLog } from '../conversions/posthog-stub.mjs';
import { stubVendors } from '../conversions/vendor-stubs.mjs';
import { googleStandIn } from './google-stand-in.mjs';

// The page the person is on names a condition: only the browser may know it.
const CONDITION = 'depression-treatment';
const START = `/dev/google-sign-in?from=%2F${CONDITION}&n=2`;
const KEPT = 'koott_google_return_page';
const SIGNED_IN = 'Signed in as asha.menon@e2e.test';
const FAILED = 'Google sign-in failed. Please try again.';
const REFUSED = 'Google sign-in could not be verified. Please try again.';
const FULL_PAGE_FAILED = 'Authentication failed. Please try again.';
const BY_HAND = 'No active session found. Please log in again.';

const button = (page) => page.getByRole('button', { name: 'Continue with Google' }).first();
const status = (page) => page.getByRole('status');
const at = (page) => { const u = new URL(page.url()); return u.pathname + u.search; };
const exchanges = (api) => api.requests.filter((r) => r.path === '/auth/google-login');
const starts = (api) => api.requests.filter((r) => r.path === '/auth/google/start');
const noPopups = (context) => context.addInitScript(() => { window.open = () => null; });
const noChannel = (context) => context.addInitScript(() => { delete window.BroadcastChannel; });

/** A browser with the mock backend and the made-up Google, and a list of every address it calls. */
async function setUp(page, baseURL, { overrides = {}, vendors = false } = {}) {
  const context = page.context();
  await context.clock.install({ time: FIXED_NOW_MS });
  await skipSplashAndConsent(context);
  const google = googleStandIn({ appOrigin: baseURL });
  const answers = { ...google.overrides, ...overrides };
  const api = await installMockBackend(context, { appOrigin: baseURL, overrides: answers });
  const stubs = vendors ? await stubVendors(context) : null;
  await google.install(context);
  const requests = [];
  const logged = [];
  context.on('request', (r) => requests.push(r));
  context.on('console', (m) => logged.push(m.text()));
  context.on('weberror', (e) => logged.push(String(e.error().stack)));
  return { context, google, answers, api, stubs, requests, logged };
}

/** What every journey ends with: koott-b refused only what was expected, and no Supabase. */
async function nothingOdd({ api, google, requests }, refused = []) {
  // The person's page is in nothing that koott-b was asked or that was opened at Google: address,
  // headers, body, and the readable part of the state.
  const state = (href) => Buffer.from((new URL(href).searchParams.get('state') || '').split('.')[0], 'base64url').toString();
  // One known exception, on every page and older than this sign-in: with analytics allowed,
  // PostHog's own cookie holds the first address of the visit, and cookies go to koott-b too.
  const headersOf = (href, headers) => JSON.stringify(href.startsWith('http://localhost:5999/')
    ? { ...headers, cookie: (headers.cookie || '').split('; ').filter((c) => !/^ph_\w+_posthog=/.test(c)).join('; ') }
    : headers);
  const outside = requests.filter((r) => /^(http:\/\/localhost:5999|https:\/\/accounts\.google\.com)\//.test(r.url()));
  expect(outside.length).toBeGreaterThan(0);
  const told = await Promise.all(outside.map(async (r) => [r.url(), headersOf(r.url(), await r.allHeaders().catch(() => r.headers())), r.postData()].join('\n')));
  expect([...told, ...google.visits, ...google.visits.map(state)].filter((text) => text.includes(CONDITION))).toEqual([]);
  expect(google.problems).toEqual(refused);
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
  expect(api.supabase).toEqual([]);
  expect(requests.map((r) => r.url()).filter((u) => /supabase/i.test(u))).toEqual([]);
}

async function openPopup(page) {
  const opened = page.waitForEvent('popup');
  await button(page).click();
  const popup = await opened;
  await popup.waitForURL('https://accounts.google.com/**');
  return popup;
}
async function choose(popup, name) {
  const closed = popup.waitForEvent('close', { timeout: 30_000 });
  await popup.getByRole('link', { name }).click();
  await closed;
}
async function open(page) {
  await page.goto(START);
  await expect(status(page)).toHaveText('Not signed in');
}

/** Holds the exchange, so a test can look at the return page while it waits. */
async function holdExchange(context) {
  let release;
  const held = new Promise((r) => { release = r; });
  await context.route(/\/api\/auth\/google-login$/, async (route) => {
    if (route.request().method() === 'POST') await held;
    await route.fallback();
  });
  return release;
}

/** Everything a page could still read, apart from the browser's own timing entry (lib/googleReturn). */
const readable = (page) => page.evaluate(() => JSON.stringify([
  window.location.href, document.URL, document.referrer, document.title, document.cookie, window.name, history.state,
  { ...localStorage }, { ...sessionStorage }, window.__heard, window.__addresses,
  Object.getOwnPropertyNames(window).map((k) => { try { const v = window[k]; return [k, typeof v === 'object' ? JSON.stringify(v) : String(v)]; } catch { return [k, '']; } }),
  window.dataLayer?.map((x) => JSON.stringify(x)),
  window.navigation?.entries().map((e) => [e.url, JSON.stringify(e.getState() ?? null)]),
  [window.navigation?.activation?.entry?.url, window.navigation?.activation?.from?.url, window.navigation?.currentEntry?.url],
  document.documentElement.outerHTML,
  performance.getEntries().filter((e) => e.entryType !== 'navigation').map((e) => e.name),
]));
/** Write down every channel and window message, and every address the site asks the browser to remember. */
const listen = (context) => context.addInitScript(() => {
  window.__heard = [];
  window.__addresses = [];
  const channel = new BroadcastChannel('koott-google-sign-in');
  channel.onmessage = (e) => window.__heard.push(e.data);
  window.addEventListener('message', (e) => window.__heard.push(e.data));
  for (const how of ['pushState', 'replaceState']) {
    const real = History.prototype[how];
    History.prototype[how] = function record(state, title, url) {
      window.__addresses.push([how, JSON.stringify(state), String(url)]);
      return real.call(this, state, title, url);
    };
  }
});

test('the popup signs in and closes, a second tab stays as it was, and nothing usable is left anywhere', async ({ page, baseURL }) => {
  const setup = await setUp(page, baseURL);
  const { context, google, api, requests, logged } = setup;
  await listen(context);
  const release = await holdExchange(context);
  const other = await context.newPage();
  await open(other);
  await open(page);

  const popup = await openPopup(page);
  await popup.getByRole('link', { name: 'Continue' }).click();
  await popup.waitForURL(`${baseURL}/auth/callback`); // the plain address, with nothing behind it
  await expect.poll(() => requests.filter((r) => r.url().endsWith('/auth/google-login') && r.method() === 'POST').length).toBe(1);
  const inPopup = await readable(popup);
  const closed = popup.waitForEvent('close');
  release();
  await closed;

  await expect(status(page)).toHaveText(SIGNED_IN);
  expect(at(page)).toBe(START);
  expect(starts(api).map((r) => r.body)).toEqual([{ redirectUri: `${baseURL}/auth/callback`, mode: 'popup', attempt: expect.stringMatching(/^[\w-]{32}$/) }]);
  expect(exchanges(api)).toHaveLength(1);

  // The other tab heard who signed in, and did nothing.
  await expect.poll(() => other.evaluate(() => window.__heard.length)).toBe(1);
  await expect(status(other)).toHaveText('Not signed in');
  expect(at(other)).toBe(START);

  const secrets = google.secrets();
  expect(secrets).toHaveLength(2); // one code, one signature
  for (const [where, text] of Object.entries({ inPopup, page: await readable(page), other: await readable(other), console: logged.join('\n') })) {
    for (const secret of secrets) expect(text, where).not.toContain(secret);
  }
  await nothingOdd(setup);
});

test('Google\'s answer reaches koott-b and nobody else: no referrer, no analytics, no advertising', async ({ page, baseURL }) => {
  await posthogLog.clear();
  const setup = await setUp(page, baseURL, { vendors: true });
  const { context, google, stubs, requests, api } = setup;
  await noPopups(context);
  await listen(context);
  await context.addInitScript((now) => {
    // PostHog records nothing from a browser that says it is automated.
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
    Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined });
    Object.defineProperty(Navigator.prototype, 'userAgent', { get: () => 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36' });
    localStorage.setItem('koott_consent', JSON.stringify({ analytics: true, advertising: true, version: 'v2', at: now }));
  }, FIXED_NOW_MS);
  // As assessments-private does: Playwright loses the keepalive request behind this 308.
  await context.route(/\/posthog\/e\/(\?|$)/, (route) => route.continue({ url: route.request().url().replace('/posthog/e/', '/posthog/e') }));
  const release = await holdExchange(context);
  await open(page);
  await button(page).click();
  await page.getByRole('link', { name: 'Continue' }).click();
  await page.waitForURL(`${baseURL}/auth/callback`);
  // The platforms start on the return page while it waits.
  await expect.poll(() => stubs.pageViews().length).toBeGreaterThan(0);
  await expect.poll(async () => (await posthogLog.events()).filter((e) => JSON.stringify(e).includes('/auth')).length, { timeout: 30_000 }).toBeGreaterThan(0);
  await page.evaluate(() => { queueMicrotask(() => { throw new Error(`Failed at ${window.location.href}`); }); });
  await page.waitForTimeout(3000);
  const seen = await readable(page);
  release();
  await expect(status(page)).toHaveText(SIGNED_IN);
  await page.waitForTimeout(2000);

  const secrets = google.secrets();
  expect(secrets).toHaveLength(2);
  const plain = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
  const rest = [];
  const own = [];
  for (const r of requests) {
    const url = new URL(r.url());
    const text = [plain(r.url()), plain(JSON.stringify(await r.allHeaders().catch(() => r.headers()))), r.postData() || ''].join('\n');
    // The three that carry it by design: Google's page (the state), the way back, the exchange.
    if (url.hostname === 'accounts.google.com' || (url.pathname === '/auth/callback' && r.isNavigationRequest()) || (r.method() === 'POST' && url.pathname === '/api/auth/google-login')) own.push(url.pathname);
    else rest.push(text);
  }
  expect(own.sort()).toEqual(['/api/auth/google-login', '/auth/callback', '/o/oauth2/v2/auth']);
  expect(rest.length).toBeGreaterThan(20);
  const heard = [...rest, ...stubs.log.filter((r) => r.host !== 'accounts.google.com').map((r) => r.text), ...(await posthogLog.requests()).map((r) => r.text), ...setup.logged, seen].join('\n');
  for (const secret of secrets) expect(heard).not.toContain(secret);
  expect(exchanges(api)).toHaveLength(1);
  await nothingOdd(setup);
});

for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
  for (const [why, prepare] of [['popups are blocked', noPopups], ['windows cannot pass messages', noChannel]]) {
    test(`the full page, when ${why} @ ${viewport.width}`, async ({ page, baseURL }) => {
      const setup = await setUp(page, baseURL);
      await page.setViewportSize(viewport);
      await prepare(setup.context);
      await open(page);
      await button(page).click();
      await page.getByRole('link', { name: 'Continue' }).click();
      await expect(status(page)).toHaveText(SIGNED_IN);
      expect(at(page)).toBe(START);
      expect(setup.context.pages()).toHaveLength(1);
      expect(starts(setup.api)[0].body.mode).toBe('page');
      expect(await page.evaluate((key) => sessionStorage.getItem(key), KEPT)).toBeNull();
      await nothingOdd(setup);
    });
  }
}

for (const [what, change] of [
  ['outside Koott', { path: 'https://evil.example/x' }],
  ['kept for another attempt', { attempt: 'B'.repeat(24) }],
  ['that was not kept', null],
]) {
  test(`a return page ${what} leads Home, signed in`, async ({ page, baseURL }) => {
    const setup = await setUp(page, baseURL);
    await noPopups(setup.context);
    // On the way back, before the site's own code runs.
    await setup.context.addInitScript(([key, other]) => {
      if (window.location.pathname !== '/auth/callback') return;
      const kept = JSON.parse(sessionStorage.getItem(key));
      sessionStorage.setItem('was_kept', kept.path);
      if (other) sessionStorage.setItem(key, JSON.stringify({ ...kept, ...other }));
      else sessionStorage.removeItem(key);
    }, [KEPT, change]);
    await open(page);
    await button(page).click();
    await page.getByRole('link', { name: 'Continue' }).click();
    await page.waitForURL(`${baseURL}/`);
    expect(await page.evaluate((key) => [sessionStorage.getItem('was_kept'), sessionStorage.getItem(key), JSON.parse(localStorage.getItem('userData'))?.email], KEPT))
      .toEqual([START, null, 'asha.menon@e2e.test']);
    await nothingOdd(setup);
  });
}

test('stopping in the popup: closed, cancelled, or the button pressed again; then it still works', async ({ page, baseURL }) => {
  const setup = await setUp(page, baseURL);
  await open(page);
  const quiet = async () => {
    await expect(status(page)).toHaveText('Not signed in');
    await expect(page.locator('main').getByRole('alert')).toHaveCount(0);
    expect(at(page)).toBe(START);
  };
  await (await openPopup(page)).close();
  await quiet();
  await choose(await openPopup(page), 'Cancel');
  await quiet();
  expect(await page.evaluate(() => localStorage.getItem('auth_error'))).toBeNull();
  expect(exchanges(setup.api)).toEqual([]);

  // Pressed again while Google is open: the same window, a new attempt.
  const popup = await openPopup(page);
  await button(page).click();
  await expect.poll(() => setup.google.visits.length).toBe(4);
  for (const p of setup.context.pages().filter((p) => p !== page && p !== popup)) await p.waitForLoadState();
  const latest = setup.context.pages().at(-1);
  await choose(latest, 'Continue');
  await expect(status(page)).toHaveText(SIGNED_IN);
  await nothingOdd(setup);
});

test('stopping on the full page: Cancel, Back and the return page opened by hand; then it still works', async ({ page, baseURL }) => {
  const setup = await setUp(page, baseURL);
  await noPopups(setup.context);
  await open(page);
  await button(page).click();
  await page.getByRole('link', { name: 'Cancel' }).click();
  await page.waitForURL(`${baseURL}${START}`);
  await expect(status(page)).toHaveText('Not signed in');
  await expect(page.getByText(/failed/i)).toHaveCount(0);

  await button(page).click();
  await expect(page.getByRole('link', { name: 'Continue' })).toBeVisible();
  await page.goBack();
  await expect(status(page)).toHaveText('Not signed in');
  expect(at(page)).toBe(START);

  await page.goto('/auth/callback');
  await expect(page.getByText(BY_HAND)).toBeVisible();
  await page.goto('/auth/callback?code=made-up'); // half an answer
  await expect(page.getByText(BY_HAND)).toBeVisible();
  await page.waitForURL(`${baseURL}/`);
  expect(exchanges(setup.api)).toEqual([]);

  await open(page);
  await button(page).click();
  await page.getByRole('link', { name: 'Continue' }).click();
  await expect(status(page)).toHaveText(SIGNED_IN);
  // Signed in now: the return page by hand signs nobody out.
  await page.goto('/auth/callback');
  await expect(page.getByText(BY_HAND)).toBeVisible();
  await page.goto(START);
  await expect(status(page)).toHaveText(SIGNED_IN);
  await nothingOdd(setup);
});

test('a reload of the return page asks nothing again; an answer used twice or made up is refused', async ({ page, baseURL }) => {
  const setup = await setUp(page, baseURL);
  const { context, api, google } = setup;
  await noPopups(context);
  const release = await holdExchange(context);
  await open(page);
  await button(page).click();
  const address = await page.getByRole('link', { name: 'Continue' }).getAttribute('href');
  await page.getByRole('link', { name: 'Continue' }).click();
  await page.waitForURL(`${baseURL}/auth/callback`);
  release();
  await expect(status(page)).toHaveText(SIGNED_IN);
  expect(exchanges(api)).toHaveLength(1);
  await page.goto('/auth/callback');
  await page.reload();
  await expect(page.getByText(BY_HAND)).toBeVisible();
  expect(exchanges(api)).toHaveLength(1);

  // The whole address again, as from a copied link; then one with a state somebody wrote.
  await page.goto(address);
  await expect(page.getByText(FULL_PAGE_FAILED)).toBeVisible();
  const forged = Buffer.from(JSON.stringify({ mode: 'page', returnUrl: `${baseURL}/faq` })).toString('base64url');
  await page.goto(`/auth/callback?code=made-up&state=${forged}.x`);
  await expect(page.getByText(FULL_PAGE_FAILED)).toBeVisible();
  // Neither signed anybody out.
  await page.goto(START);
  await expect(status(page)).toHaveText(SIGNED_IN);
  await nothingOdd(setup, ['state used before', 'unknown state']);
  expect(google.linked).toEqual([]);
});

test('real failures show today\'s words, and the button works again', async ({ page, baseURL }) => {
  const setup = await setUp(page, baseURL);
  const { answers, google, api } = setup;
  const real = google.overrides;
  await open(page);
  const says = async (words) => {
    await expect(page.locator('main').getByRole('alert')).toHaveText(words);
    await expect(status(page)).toHaveText('Not signed in');
    expect(setup.context.pages()).toHaveLength(1);
  };
  const pressed = async () => {
    const closed = page.waitForEvent('popup').then((p) => p.isClosed() || p.waitForEvent('close'));
    await button(page).click();
    await closed;
  };
  // koott-b has the other setting: 503 at the start, or 401 at the exchange.
  answers['POST /auth/google/start'] = (ctx) => ctx.raw(503, { success: false, message: 'Google sign-in is not available' });
  await pressed();
  await says('Google sign-in is not available');
  answers['POST /auth/google/start'] = real['POST /auth/google/start'];
  answers['POST /auth/google-login'] = (ctx) => ctx.raw(401, { success: false, message: REFUSED });
  await choose(await openPopup(page), 'Continue');
  await says(REFUSED);
  // Google itself failed.
  answers['POST /auth/google-login'] = real['POST /auth/google-login'];
  await choose(await openPopup(page), 'Break');
  await says(FAILED);
  // An address that is not Google's is not opened.
  answers['POST /auth/google/start'] = () => ({ url: 'https://accounts.google.com.evil.example/' });
  await pressed();
  await says(FAILED);
  expect(setup.requests.filter((r) => r.url().includes('evil.example'))).toEqual([]);
  // The connection is lost, at the start and at the exchange.
  answers['POST /auth/google/start'] = (ctx) => ctx.raw(0, null);
  await pressed();
  await says(FAILED);
  answers['POST /auth/google/start'] = real['POST /auth/google/start'];
  answers['POST /auth/google-login'] = (ctx) => ctx.raw(0, null);
  await choose(await openPopup(page), 'Continue');
  await says(FAILED);

  answers['POST /auth/google-login'] = real['POST /auth/google-login'];
  await choose(await openPopup(page), 'Continue');
  await expect(status(page)).toHaveText(SIGNED_IN);
  await expect(page.locator('main').getByRole('alert')).toHaveCount(0);
  expect(api.requests.some((r) => r.path === '/auth/logout')).toBe(false);
  await nothingOdd(setup);
});

test('a signed-in client links Google from the test page', async ({ page, baseURL }) => {
  const setup = await setUp(page, baseURL);
  await signIn(page, 'client');
  await page.goto(START);
  const before = `Signed in as ${USERS.client.email}`;
  await expect(status(page)).toHaveText(before);
  const opened = page.waitForEvent('popup');
  await page.getByRole('region', { name: 'Link Google to this account' }).getByRole('button').click();
  const popup = await opened;
  await popup.waitForURL('https://accounts.google.com/**');
  await choose(popup, 'Continue');
  await expect.poll(() => setup.google.linked).toEqual([USERS.client.id]);
  await expect(status(page)).toHaveText(before);
  expect(starts(setup.api)[0].body.link).toBe(true);
  await nothingOdd(setup);
});

test('browse, sign in, reload and sign out: every address called, and none of them Supabase\'s', async ({ page, baseURL }, info) => {
  const setup = await setUp(page, baseURL);
  const { api, requests } = setup;
  for (const address of ['/', '/book-malayali-psychologists', '/faq', '/login']) {
    const res = await page.goto(address);
    const policy = res.headers()['content-security-policy-report-only'];
    // Google's sign-in page is only ever gone to, never loaded from or connected to.
    expect(policy).toBeTruthy();
    expect(policy).not.toMatch(/supabase|accounts\.google/i);
  }
  expect((await page.request.get('/auth/callback')).headers()['referrer-policy']).toBe('no-referrer');
  await open(page);
  await choose(await openPopup(page), 'Continue');
  await expect(status(page)).toHaveText(SIGNED_IN);
  await page.reload();
  await expect(status(page)).toHaveText(SIGNED_IN);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/faq');
  await page.getByRole('button', { name: /account menu/i }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect.poll(() => api.requests.filter((r) => r.path === '/auth/logout').length).toBe(1);
  await page.waitForTimeout(1500); // what sign-out may still load or call
  await page.goto(START);
  await expect(status(page)).toHaveText('Not signed in');

  const called = [...new Set(requests.map((r) => { const u = new URL(r.url()); return `${u.origin}${u.pathname.startsWith('/_next/') ? '/_next/…' : u.pathname}`; }))].sort();
  await info.attach('addresses called', { body: called.join('\n'), contentType: 'text/plain' });
  console.log(`addresses called:\n${called.join('\n')}`);
  expect([...new Set(called.map((u) => new URL(u).origin))]).toEqual(expect.arrayContaining([baseURL, 'https://accounts.google.com', 'http://localhost:5999']));
  // Nor is its code in anything the browser downloaded.
  const scripts = requests.filter((r) => r.resourceType() === 'script' && r.url().startsWith(baseURL)).map((r) => new URL(r.url()).pathname);
  expect(scripts.length).toBeGreaterThan(10);
  for (const script of new Set(scripts)) expect(await (await page.request.get(script)).text(), script).not.toMatch(SUPABASE_CODE);
  await nothingOdd(setup);
});

// Words of supabase-js's own code (its sign-in client, the header it sends, its realtime part).
const SUPABASE_CODE = /GoTrueClient|x-supabase-api-version|RealtimeClient/i;

test('no file of the build that a browser can ask for holds Supabase\'s code or address', async () => {
  const all = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.join(f.parentPath, f.name));
  // The words are still the package's: else this would pass by finding nothing.
  const own = ['auth-js', 'realtime-js'].flatMap((p) => all(`node_modules/@supabase/${p}/dist`)).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  for (const word of ['GoTrueClient', 'X-Supabase-Api-Version', 'RealtimeClient']) expect(own).toContain(word);
  const files = all('.next-google-direct/static').filter((f) => /\.(js|css|json|map)$/.test(f));
  expect(files.length).toBeGreaterThan(50);
  expect(files.filter((f) => SUPABASE_CODE.test(fs.readFileSync(f, 'utf8')) || /supabase\.e2e|\/auth\/v1/.test(fs.readFileSync(f, 'utf8')))).toEqual([]);
});
