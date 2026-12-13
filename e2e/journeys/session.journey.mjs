// The session cookie (story 10.2, requirements 6, 7, 9 and 12), on the mock backend:
//   - a client signs in with phone and code: koott-b's answer sets the httpOnly
//     `koott_session` cookie; localStorage, sessionStorage and document.cookie hold no
//     session token, and the calls carry no Authorization header;
//   - Log out (the header's account menu) calls POST /auth/logout, clears the cookie and the stored
//     profile, and the old session value no longer answers GET /auth/profile;
//   - a staff member signs in with email and password (Remember me off): the same, and
//     the cookie has no Max-Age (it ends with the browser);
//   - a browser that kept an older build's token (authToken, accessToken, token) loses
//     those keys on the first load and is not signed in by them;
//   - every page answers with the report-only CSP and COOP, and no X-Powered-By.

import { expect, test } from '@playwright/test';
import { LOGIN_CODE, LOGIN_PHONE, STAFF_LOGIN } from '../support/mock/fixtures/auth.mjs';
import { SESSION_COOKIE, sessionToken } from '../support/mock/session.mjs';
import { USERS } from '../support/mockBackend.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const OLD_TOKEN = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1LWMxIn0.an-older-build-token';

/** Everything script on the page can read: both storages and document.cookie. */
const readable = (page) => page.evaluate(() => ({
  keys: [...Object.keys(localStorage), ...Object.keys(sessionStorage)],
  values: [localStorage, sessionStorage].flatMap((s) => Object.keys(s).map((k) => s.getItem(k))).join('\n'),
  cookie: document.cookie,
}));

/** No session token anywhere script can read it. */
async function expectNoTokenReadable(page, token) {
  const r = await readable(page);
  for (const key of ['authToken', 'accessToken', 'token']) expect(r.keys).not.toContain(key);
  expect(r.values).not.toContain(token);
  expect(r.cookie).not.toContain(SESSION_COOKIE);
  expect(r.cookie).not.toContain(token);
}

const sessionCookie = async (page) => (await page.context().cookies()).find((c) => c.name === SESSION_COOKIE);

test('a client signs in by phone: the session is an httpOnly cookie; Log out ends it on the server', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL });
  const sent = [];
  page.on('request', (req) => { if (/:5999\/api\//.test(req.url())) sent.push(req); });

  await test.step('Home, signed out: the security headers are there', async () => {
    const res = await page.goto('/');
    const h = res.headers();
    expect(h['content-security-policy-report-only']).toMatch(/script-src 'self' 'unsafe-inline'/);
    expect(h['content-security-policy-report-only']).toMatch(/report-uri \/api\/csp-report/);
    expect(h['content-security-policy']).toBeUndefined();
    expect(h['cross-origin-opener-policy']).toBe('same-origin-allow-popups');
    expect(h['x-powered-by']).toBeUndefined();
    await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeVisible();
    // Nobody is signed in here, so nothing asks koott-b who it is.
    expect(api.requests.filter((r) => r.path === '/auth/profile')).toEqual([]);
  });

  const sheet = page.getByRole('dialog', { name: 'Sign in to Koott' });
  await test.step('Phone and code sign the client in', async () => {
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await sheet.getByRole('textbox', { name: /WhatsApp number/ }).fill(LOGIN_PHONE);
    await sheet.getByRole('button', { name: 'Continue' }).click();
    await sheet.getByRole('textbox', { name: 'Digit 1 of 6' }).pressSequentially(LOGIN_CODE);
    await expect(sheet).toBeHidden();
    await expect(page.getByRole('button', { name: 'My sessions', exact: true })).toBeVisible();
  });

  let token;
  await test.step('The cookie holds the session; script can read no token', async () => {
    const cookie = await sessionCookie(page);
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/', secure: false, domain: 'localhost' });
    // "Remember me" (phone sign-in keeps it on): 30 days for a client.
    expect(cookie.expires).toBeGreaterThan(Date.now() / 1000 + 29 * 86_400);
    token = cookie.value;
    await expectNoTokenReadable(page, token);
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('userData') || 'null'));
    expect(stored).toMatchObject({ role: 'client', email: 'asha.menon@e2e.test' });
    expect(JSON.stringify(stored)).not.toContain(token);
  });

  await test.step('Calls carry the cookie, never an Authorization header', async () => {
    await page.reload();
    await expect(page.getByRole('button', { name: 'My sessions', exact: true })).toBeVisible();
    // On load the stored profile is confirmed with the cookie.
    await expect.poll(() => api.requests.filter((r) => r.path === '/auth/profile').length).toBeGreaterThan(0);
    const profileCall = sent.find((r) => r.url().endsWith('/api/auth/profile'));
    const headers = await profileCall.allHeaders();
    expect(headers.cookie).toContain(`${SESSION_COOKIE}=${token}`);
    for (const req of sent) expect(Object.keys(await req.allHeaders())).not.toContain('authorization');
  });

  await test.step('Log out (header account menu): POST /auth/logout, the cookie and the profile are gone', async () => {
    // A laptop width, where the account page keeps the site header and its account menu.
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/profile');
    // SiteHeader's avatar (story 2.1): one account menu, "Log out" last.
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'Log out' }).click();
    await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeVisible();
    await expect.poll(() => api.requests.filter((r) => r.method === 'POST' && r.path === '/auth/logout').length).toBe(1);
    await expect.poll(() => sessionCookie(page)).toBeUndefined();
    const r = await readable(page);
    expect(r.keys).not.toContain('userData');
  });

  await test.step('The old session value is refused at once (cookie or header)', async () => {
    const viaHeader = await page.evaluate(async (t) => {
      const res = await fetch('http://localhost:5999/api/auth/profile', { headers: { Authorization: `Bearer ${t}` } });
      return res.status;
    }, token);
    expect(viaHeader).toBe(401);
    await page.context().addCookies([{ name: SESSION_COOKIE, value: token, url: 'http://localhost:5999', httpOnly: true, sameSite: 'Lax' }]);
    const viaCookie = await page.evaluate(async () => (await fetch('http://localhost:5999/api/auth/profile', { credentials: 'include' })).status);
    expect(viaCookie).toBe(401);
    await page.context().clearCookies({ name: SESSION_COOKIE });
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('a staff member signs in by email with Remember me off: a browser-session cookie, no token in storage', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL });
  await page.goto('/');
  const sheet = page.getByRole('dialog', { name: 'Sign in to Koott' });
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  // WhatsApp → text message → email and password.
  await sheet.getByRole('button', { name: 'Try another way' }).click();
  await sheet.getByRole('button', { name: 'Try another way' }).click();
  await page.getByPlaceholder('Email', { exact: true }).fill(STAFF_LOGIN.email);
  await page.getByPlaceholder('Password', { exact: true }).fill(STAFF_LOGIN.password);
  await page.getByRole('checkbox', { name: 'Remember me' }).uncheck();
  const answered = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'));
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  expect((await answered).status()).toBe(200);

  const login = api.requests.find((r) => r.path === '/auth/login');
  expect(login.body).toMatchObject({ email: STAFF_LOGIN.email, rememberMe: false });
  const cookie = await sessionCookie(page);
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/' });
  // No Max-Age: it ends with the browser.
  expect(cookie.expires).toBe(-1);
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('userData'))).toContain('"role":"admin"');
  await expectNoTokenReadable(page, cookie.value);
  // The staff dashboard it moves on to has no fixtures here; only the sign-in is checked.
});

test('an older build\'s stored token is dropped on the first load and signs nobody in', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL });
  await page.goto('/');
  await page.evaluate((t) => {
    for (const s of [localStorage, sessionStorage]) {
      s.setItem('authToken', t);
      s.setItem('accessToken', t);
      s.setItem('token', t);
    }
    localStorage.setItem('userData', JSON.stringify({ id: 'u-c1', role: 'client', email: 'asha.menon@e2e.test' }));
    localStorage.setItem('authRememberUntil', String(Date.now() + 86_400_000));
  }, OLD_TOKEN);
  await page.reload();
  // The kept profile is checked with koott-b: no cookie, so 401, and the browser is signed out.
  await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeVisible();
  await expect.poll(() => readable(page).then((r) => r.keys.includes('userData'))).toBe(false);
  await expectNoTokenReadable(page, OLD_TOKEN);
  expect(api.requests.filter((r) => r.path === '/auth/profile')).toHaveLength(1);
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('signIn() sets the cookie the way the mock login does and writes no token', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL, signedIn: true });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'My sessions', exact: true })).toBeVisible();
  const cookie = await sessionCookie(page);
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/', value: sessionToken(USERS.client) });
  await expectNoTokenReadable(page, cookie.value);
  await expect.poll(() => api.requests.filter((r) => r.path === '/auth/profile').length).toBe(1);
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});
