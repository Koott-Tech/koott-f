// Journey: sign in with Google through the popup (story 10.1, requirement 11),
// on the mock backend with Supabase's OAuth step mocked (mock/supabase.mjs): no
// real Supabase or Google call. From the Google test page (no live page shows
// the button today): Continue with Google → the popup goes to Supabase's
// authorize step → back to /auth/callback with a fresh result → the callback
// trades the Supabase token once at POST /auth/google-login, stores koott-b's
// session and signs out of Supabase → the popup closes and the page it started
// from shows the client signed in. Then the callback opened by hand, with a
// foreign sourceOrigin and no fresh result, posts nothing and signs nobody in.
// Story 10.2: under the shipped headers (Cross-Origin-Opener-Policy:
// same-origin-allow-popups and the report-only CSP on the opener; the CSP and COOP
// unsafe-none on /auth/callback, which a popup coming back from Google must keep its
// opener on — lib/security/csp POPUP_RETURN_PATHS) the popup still hands its result
// to the opener; koott-b's exchange sets the session cookie.

import { expect, test } from '@playwright/test';
import { FIXED_NOW_MS } from '../support/mock/clock.mjs';
import { installMockBackend } from '../support/mock/browser.mjs';
import { SUPABASE_E2E_ACCESS_TOKEN, SUPABASE_E2E_REFRESH_TOKEN } from '../support/mock/supabase.mjs';
import { skipSplashAndConsent } from '../gate/capture.mjs';
import { unexpectedMisses } from './support/journey.mjs';

const START = '/dev/google-sign-in?from=journey';

/** Every value in this page's storage, to check no Supabase token is kept. */
const storedValues = (page) => page.evaluate(() => [localStorage, sessionStorage].flatMap((s) => Object.keys(s).map((k) => `${k}=${s.getItem(k)}`)));

test('sign in with Google through the popup and land back where it started', async ({ page, baseURL }) => {
  // The popup is a second page: the clock, storage and mock go on the whole context.
  const context = page.context();
  await context.clock.install({ time: FIXED_NOW_MS });
  await skipSplashAndConsent(context);
  const api = await installMockBackend(context, { appOrigin: baseURL });
  const callbackHeaders = [];
  context.on('response', (res) => {
    if (new URL(res.url()).pathname === '/auth/callback') callbackHeaders.push(res.headers());
  });

  await test.step('The test page loads, signed out, under the shipped headers', async () => {
    const res = await page.goto(START);
    expect(res.headers()['cross-origin-opener-policy']).toBe('same-origin-allow-popups');
    expect(res.headers()['content-security-policy-report-only']).toBeTruthy();
    await expect(page.getByRole('status')).toHaveText('Not signed in');
  });

  await test.step('Continue with Google: the popup signs in and closes', async () => {
    const popupOpened = page.waitForEvent('popup');
    await page.getByRole('button', { name: 'Continue with Google' }).click();
    const popup = await popupOpened;
    if (!popup.isClosed()) await popup.waitForEvent('close', { timeout: 30_000 });
  });

  await test.step('The callback page answered with the CSP, and COOP unsafe-none so it keeps its opener', async () => {
    expect(callbackHeaders.length).toBeGreaterThan(0);
    for (const h of callbackHeaders) {
      expect(h['cross-origin-opener-policy']).toBe('unsafe-none');
      expect(h['content-security-policy-report-only']).toBeTruthy();
    }
  });

  await test.step('Back on the page it started from, signed in as the fixture client', async () => {
    await expect(page.getByRole('status')).toHaveText('Signed in as asha.menon@e2e.test');
    expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(START);
  });

  await test.step('The Supabase token went once to the exchange, and nowhere else', async () => {
    const exchanges = api.requests.filter((r) => r.path === '/auth/google-login');
    expect(exchanges).toHaveLength(1);
    expect(exchanges[0]).toMatchObject({ method: 'POST', body: { idToken: SUPABASE_E2E_ACCESS_TOKEN } });
    const authorize = api.supabase.find((r) => r.path === '/auth/v1/authorize');
    const redirectTo = new URL(authorize.query.redirect_to);
    expect(redirectTo.pathname).toBe('/auth/callback');
    expect(redirectTo.searchParams.has('sourceOrigin')).toBe(false);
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

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('the callback opened with a foreign sourceOrigin and no fresh result posts nothing', async ({ page, baseURL }) => {
  const context = page.context();
  await context.clock.install({ time: FIXED_NOW_MS });
  await skipSplashAndConsent(context);
  const api = await installMockBackend(context, { appOrigin: baseURL });

  await page.goto(START);
  await expect(page.getByRole('status')).toHaveText('Not signed in');
  // The opener records every message it gets, from anywhere.
  await page.evaluate(() => {
    window.__messages = [];
    window.addEventListener('message', (e) => window.__messages.push({ origin: e.origin, data: e.data }));
  });

  const popupOpened = page.waitForEvent('popup');
  await page.evaluate(() => {
    window.open('/auth/callback?mode=popup&sourceOrigin=https%3A%2F%2Fattacker.example&returnUrl=%2F%2Fevil.example', 'koott-google-auth');
  });
  const popup = await popupOpened;
  await expect(popup.getByText('No active session found. Please log in again.')).toBeVisible();

  expect(await page.evaluate(() => window.__messages)).toEqual([]);
  expect(api.requests.filter((r) => r.path === '/auth/google-login')).toEqual([]);
  expect(api.supabase).toEqual([]);
  await expect(page.getByRole('status')).toHaveText('Not signed in');
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});
