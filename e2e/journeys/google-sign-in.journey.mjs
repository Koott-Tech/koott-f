// Journey: sign in with Google through the popup (story 10.1, requirement 11),
// on the mock backend with Supabase's OAuth step mocked (mock/supabase.mjs): no
// real Supabase or Google call. From the Google test page (no live page shows
// the button today): Continue with Google → the popup goes to Supabase's
// authorize step → back to /auth/callback with a fresh result → the callback
// trades the Supabase token once at POST /auth/google-login (koott-b's exchange
// sets the session cookie) and signs out of Supabase → it announces the result
// on the same-origin sign-in channel with the button's attempt id and closes
// itself → the page it started from shows the client signed in.
// Story 10.2: under the shipped headers (Cross-Origin-Opener-Policy and the
// report-only CSP on every page). Story 10.6: every page, /auth/callback included,
// answers COOP same-origin-allow-popups; the hand-off never reads the opener, so the
// same steps also work with every Koott page answering COOP same-origin (a route
// rewrites the header); a second tab on the same page hears the result on the
// channel but acts on nothing (it has no attempt of its own); and the
// callback opened by hand, with a foreign sourceOrigin and no fresh result, posts
// nothing on the channel and signs nobody in.

import { expect, test } from '@playwright/test';
import { FIXED_NOW_MS } from '../support/mock/clock.mjs';
import { installMockBackend } from '../support/mock/browser.mjs';
import { SUPABASE_E2E_ACCESS_TOKEN, SUPABASE_E2E_REFRESH_TOKEN, SUPABASE_E2E_URL, answerSupabase } from '../support/mock/supabase.mjs';
import { skipSplashAndConsent } from '../gate/capture.mjs';
import { unexpectedMisses } from './support/journey.mjs';

const START = '/dev/google-sign-in?from=journey';
const CHANNEL = 'koott-google-sign-in';
const SHIPPED_COOP = 'same-origin-allow-popups';
const ATTEMPT_ID = /^[A-Za-z0-9_-]{16,64}$/;

/** Every value in this page's storage, to check no Supabase token is kept. */
const storedValues = (page) => page.evaluate(() => [localStorage, sessionStorage].flatMap((s) => Object.keys(s).map((k) => `${k}=${s.getItem(k)}`)));

/** Record, in this page, every message on the sign-in channel and every window message. */
const recordMessages = (page) => page.evaluate((name) => {
  window.__channel = [];
  window.__messages = [];
  const ch = new BroadcastChannel(name);
  ch.onmessage = (e) => window.__channel.push(e.data);
  window.addEventListener('message', (e) => window.__messages.push({ origin: e.origin, data: e.data }));
}, CHANNEL);

/** A context with the fixtures' clock, a returning visitor's storage and the mock backend. */
async function setUp(page, baseURL, { coop } = {}) {
  const context = page.context();
  await context.clock.install({ time: FIXED_NOW_MS });
  await skipSplashAndConsent(context);
  const api = await installMockBackend(context, { appOrigin: baseURL });
  if (coop) {
    // Every Koott page (the popup's return page included) answers this COOP instead.
    await context.route((url) => url.href.startsWith(baseURL), async (route) => {
      if (route.request().resourceType() !== 'document') return route.fallback();
      const response = await route.fetch({ maxRedirects: 0 });
      return route.fulfill({ response, headers: { ...response.headers(), 'cross-origin-opener-policy': coop } });
    });
    // A route sees only the first address of a redirect, so the mocked authorize step's
    // 302 back to /auth/callback would skip the rewrite: here it answers with a page
    // that goes to the same address, which the route above then answers.
    await context.route(`${SUPABASE_E2E_URL}/auth/v1/authorize**`, (route) => answerSupabase({
      request: () => route.request(),
      fulfill: ({ status, headers, ...rest }) => (status === 302 && headers?.Location
        ? route.fulfill({ status: 200, contentType: 'text/html', body: `<!doctype html><script>location.replace(${JSON.stringify(headers.Location)})</script>` })
        : route.fulfill({ status, headers, ...rest })),
    }, api.supabase));
  }
  const callbackHeaders = [];
  context.on('response', (res) => {
    if (new URL(res.url()).pathname === '/auth/callback') callbackHeaders.push(res.headers());
  });
  return { context, api, callbackHeaders };
}

/** Continue with Google, through the popup, back to START; checks the whole way. */
async function signInThroughPopup(page, { context, api, callbackHeaders }, coop) {
  await test.step(`The test page loads, signed out, with COOP ${coop} and the report-only CSP`, async () => {
    const res = await page.goto(START);
    expect(res.headers()['cross-origin-opener-policy']).toBe(coop);
    expect(res.headers()['content-security-policy-report-only']).toBeTruthy();
    await expect(page.getByRole('status')).toHaveText('Not signed in');
  });

  await test.step('Continue with Google: the popup signs in and closes itself', async () => {
    await recordMessages(page);
    const popupOpened = page.waitForEvent('popup');
    await page.getByRole('button', { name: 'Continue with Google' }).click();
    const popup = await popupOpened;
    if (!popup.isClosed()) await popup.waitForEvent('close', { timeout: 30_000 });
  });

  await test.step(`The callback page answered with the CSP and COOP ${coop}`, async () => {
    expect(callbackHeaders.length).toBeGreaterThan(0);
    for (const h of callbackHeaders) {
      expect(h['cross-origin-opener-policy']).toBe(coop);
      expect(h['content-security-policy-report-only']).toBeTruthy();
    }
  });

  await test.step('Back on the page it started from, signed in as the fixture client', async () => {
    await expect(page.getByRole('status')).toHaveText('Signed in as asha.menon@e2e.test');
    expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(START);
  });

  await test.step('The result came on the sign-in channel with the attempt id the button sent, and no token', async () => {
    const authorize = api.supabase.find((r) => r.path === '/auth/v1/authorize');
    const redirectTo = new URL(authorize.query.redirect_to);
    expect(redirectTo.pathname).toBe('/auth/callback');
    expect(redirectTo.searchParams.get('mode')).toBe('popup');
    expect(redirectTo.searchParams.has('sourceOrigin')).toBe(false);
    const attempt = redirectTo.searchParams.get('attempt');
    expect(attempt).toMatch(ATTEMPT_ID);
    const channel = await page.evaluate(() => window.__channel);
    expect(channel).toHaveLength(1);
    expect(channel[0]).toMatchObject({ attempt, success: true, payload: { user: { email: 'asha.menon@e2e.test' } } });
    expect(JSON.stringify(channel[0])).not.toContain(SUPABASE_E2E_ACCESS_TOKEN);
    // Nothing came through the opener.
    expect(await page.evaluate(() => window.__messages)).toEqual([]);
  });

  await test.step('The Supabase token went once to the exchange, and nowhere else', async () => {
    const exchanges = api.requests.filter((r) => r.path === '/auth/google-login');
    expect(exchanges).toHaveLength(1);
    expect(exchanges[0]).toMatchObject({ method: 'POST', body: { idToken: SUPABASE_E2E_ACCESS_TOKEN } });
    expect(api.supabase.filter((r) => r.method === 'POST' && r.path === '/auth/v1/logout')).toHaveLength(1);
    // koott-b's session is the httpOnly cookie its exchange set; the user is stored; no
    // Supabase token (and no session token) is kept anywhere script can read.
    const cookie = (await context.cookies()).find((c) => c.name === 'koott_session');
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax' });
    const stored = await storedValues(page);
    expect(stored.some((v) => v.startsWith('userData=') && v.includes('"role":"client"'))).toBe(true);
    for (const v of stored) {
      expect(v).not.toContain(cookie.value);
      expect(v).not.toContain(SUPABASE_E2E_ACCESS_TOKEN);
      expect(v).not.toContain(SUPABASE_E2E_REFRESH_TOKEN);
    }
  });
}

test('sign in with Google through the popup and land back where it started', async ({ page, baseURL }) => {
  const setup = await setUp(page, baseURL);
  await signInThroughPopup(page, setup, SHIPPED_COOP);

  await test.step('Every page answers the same COOP and the report-only CSP: /, /faq too', async () => {
    for (const path of ['/', '/faq', START, '/auth/callback']) {
      const res = await page.request.get(path);
      expect(res.headers()['cross-origin-opener-policy'], path).toBe(SHIPPED_COOP);
      expect(res.headers()['content-security-policy-report-only'], path).toBeTruthy();
    }
  });

  expect(unexpectedMisses(setup.api), 'calls the mock backend has no answer for').toEqual([]);
  expect(setup.api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('the hand-off needs no opener: the same sign-in with every Koott page on COOP same-origin', async ({ page, baseURL }) => {
  const setup = await setUp(page, baseURL, { coop: 'same-origin' });
  await signInThroughPopup(page, setup, 'same-origin');
  expect(unexpectedMisses(setup.api), 'calls the mock backend has no answer for').toEqual([]);
  expect(setup.api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('another tab on the same page hears the result but acts on nothing', async ({ page, baseURL }) => {
  const setup = await setUp(page, baseURL);
  const other = await setup.context.newPage();
  await other.goto(START);
  await expect(other.getByRole('status')).toHaveText('Not signed in');
  await recordMessages(other);

  await signInThroughPopup(page, setup, SHIPPED_COOP);

  await test.step('The other tab heard the result on the channel but did not act on it', async () => {
    await expect.poll(() => other.evaluate(() => window.__channel.length)).toBe(1);
    await expect(other.getByRole('status')).toHaveText('Not signed in');
    expect(new URL(other.url()).pathname + new URL(other.url()).search).toBe(START);
  });

  expect(setup.api.requests.filter((r) => r.path === '/auth/google-login')).toHaveLength(1);
  expect(unexpectedMisses(setup.api), 'calls the mock backend has no answer for').toEqual([]);
  expect(setup.api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('the callback opened with a foreign sourceOrigin and no fresh result posts nothing', async ({ page, baseURL }) => {
  const { api } = await setUp(page, baseURL);

  await page.goto(START);
  await expect(page.getByRole('status')).toHaveText('Not signed in');
  // The page records every message on the sign-in channel, and every window message from anywhere.
  await recordMessages(page);

  for (const attempt of ['', '&attempt=Zq3xV8mN2pL5tR7wY1cB4dF6']) {
    const popupOpened = page.waitForEvent('popup');
    await page.evaluate((query) => {
      window.open(`/auth/callback?mode=popup${query}&sourceOrigin=https%3A%2F%2Fattacker.example&returnUrl=%2F%2Fevil.example`, '_blank');
    }, attempt);
    const popup = await popupOpened;
    await expect(popup.getByText('No active session found. Please log in again.')).toBeVisible();
    await popup.close();
  }

  expect(await page.evaluate(() => window.__channel)).toEqual([]);
  expect(await page.evaluate(() => window.__messages)).toEqual([]);
  expect(api.requests.filter((r) => r.path === '/auth/google-login')).toEqual([]);
  expect(api.supabase).toEqual([]);
  await expect(page.getByRole('status')).toHaveText('Not signed in');
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});
