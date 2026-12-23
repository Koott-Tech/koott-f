// Story 5.10: the link of the "choose a new password" email, /login#reset=<token>, as a
// person meets it: on a phone and on a laptop, with the keyboard only, refused, unanswered,
// opened a second time, and in a browser where somebody is signed in. That the token goes
// nowhere but into its one request is e2e/conversions/reset-link.conversions.mjs.
// PICTURES=<folder> keeps a picture of every state.

import { expect, test } from '@playwright/test';
import { STAFF_LOGIN } from '../support/mock/fixtures/auth.mjs';
import { sessionUserOf } from '../support/mock/session.mjs';
import { AxeBuilder } from '@axe-core/playwright';
import { settled } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const TOKEN = 'made-up-token-0123456789abcdef';
const OTHER = 'second-made-up-token-456789';
const PASSWORD = 'Made-up-Pa55!';
const RESET = 'POST /auth/reset-password';

const done = (ctx) => ctx.raw(200, { success: true, message: 'ok' });
const badLink = (ctx) => ctx.raw(400, { success: false, message: 'This link has expired.', error: 'RESET_LINK_INVALID', statusCode: 400, code: 'BAD_REQUEST' });
const badCode = (ctx) => ctx.raw(400, { success: false, message: 'Invalid or expired OTP', error: 'INVALID_OTP', statusCode: 400, code: 'BAD_REQUEST' });
const weak = (ctx) => ctx.raw(400, { success: false, message: 'Password does not meet requirements', error: ['Too common', 'Used before'], statusCode: 400, code: 'BAD_REQUEST' });

const panel = (page) => page.locator('[data-email-panel]');
const button = (page, name) => panel(page).getByRole('button', { name, exact: true });
const newPassword = (page) => panel(page).getByPlaceholder('New password', { exact: true });
const emailSignIn = (page) => panel(page).getByPlaceholder('Password', { exact: true });
const picture = async (page, name) => {
  if (!process.env.PICTURES) return;
  await settled(page);
  await page.screenshot({ path: `${process.env.PICTURES}/${name}-${page.viewportSize().width}.png` });
};
async function save(page) {
  await newPassword(page).fill(PASSWORD);
  await panel(page).getByPlaceholder('Confirm new password').fill(PASSWORD);
  await button(page, 'Reset Password').click();
}
const sent = (api) => api.requests.filter((r) => r.path === '/auth/reset-password').map((r) => r.body);
const nothingOdd = (api) => {
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
};
/** Axe finds nothing but what today's form has: its show/hide buttons (`eyes`) are small. */
async function accessible(page, eyes) {
  await settled(page);
  const { violations } = await new AxeBuilder({ page }).include('[data-email-panel]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa']).analyze();
  const found = violations.filter((v) => ['critical', 'serious'].includes(v.impact)).flatMap((v) => v.nodes.map((n) => [v.id, n.html.includes('right-2')]));
  expect(found).toEqual(Array(eyes).fill(['target-size', true]));
}

for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
  test(`the link, a refused password, a good one, the email sign-in @ ${viewport.width}`, async ({ page, baseURL }) => {
    await page.setViewportSize(viewport);
    const overrides = { [RESET]: weak };
    const { api } = await startJourney(page, { baseURL, overrides });
    await page.goto(`/login?next=%2Fadmin%2Fplans#reset=${TOKEN}`);
    await expect(newPassword(page)).toBeVisible();
    await expect(page).toHaveURL(`${baseURL}/login?next=%2Fadmin%2Fplans`);
    await expect(panel(page).getByPlaceholder(/OTP/)).toHaveCount(0);
    await accessible(page, 2);
    await picture(page, 'link-1-form');

    await newPassword(page).fill('short');
    await expect(panel(page).getByText('Password must include:')).toBeVisible();
    await picture(page, 'link-2-rules');

    await save(page);
    await expect(panel(page).getByRole('alert')).toContainText('Too common');
    await accessible(page, 2);
    await picture(page, 'link-3-refused');

    overrides[RESET] = done;
    await button(page, 'Reset Password').click();
    await expect(panel(page).getByRole('status')).toHaveText('Password reset successfully! You can now log in.');
    await expect(emailSignIn(page)).toBeVisible();
    await accessible(page, 1);
    await picture(page, 'link-4-done');
    expect(sent(api)).toEqual([{ token: TOKEN, newPassword: PASSWORD }, { token: TOKEN, newPassword: PASSWORD }]);

    // No automatic sign-in; the ordinary one then goes to `next`.
    expect(api.requests.some((r) => r.path === '/auth/login')).toBe(false);
    await panel(page).getByPlaceholder('Email', { exact: true }).fill(STAFF_LOGIN.email);
    await emailSignIn(page).fill(STAFF_LOGIN.password);
    await button(page, 'Sign in').click();
    await expect(page).toHaveURL(`${baseURL}/admin/plans`);
    nothingOdd(api);
  });

  test(`no answer, then a used link: sign in first, or a new code @ ${viewport.width}`, async ({ page, baseURL }) => {
    await page.setViewportSize(viewport);
    const overrides = { [RESET]: (ctx) => ctx.raw(504, { message: 'Gateway timeout' }) };
    const { api } = await startJourney(page, { baseURL, overrides });
    await page.goto(`/login#reset=${TOKEN}`);
    await save(page);
    await expect(panel(page).getByRole('alert')).toContainText('may already be saved');
    await picture(page, 'link-5-no-answer');
    overrides[RESET] = badLink;
    await button(page, 'Reset Password').click();
    await expect(panel(page).getByRole('alert')).toHaveText('Your new password may already be saved. Try signing in with it first. This link has expired.');
    await expect(button(page, 'Back to login')).toBeFocused();
    await accessible(page, 0);
    await picture(page, 'link-6-used');
    await button(page, 'Forgot password?').click();
    await expect(button(page, 'Send OTP')).toBeVisible();

    // The step with the code: the email may have a link instead. No password uses up the code.
    await panel(page).getByPlaceholder('Email address').fill('asha.menon@e2e.test');
    await button(page, 'Send OTP').click();
    const code = panel(page).getByPlaceholder('OTP code (6 digits)');
    await expect(code).toHaveAccessibleDescription('If the email has a link, use that.');
    await accessible(page, 2);
    await picture(page, 'code-1-step');
    await code.fill('123456');
    overrides[RESET] = badCode;
    await save(page);
    await expect(panel(page).getByText('Invalid or expired OTP', { exact: true })).toBeVisible();
    await expect(code).toHaveValue('123456');
    await picture(page, 'code-2-refused');
    nothingOdd(api);
  });
}

test('with the keyboard only', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const { api } = await startJourney(page, { baseURL, overrides: { [RESET]: done } });
  await page.goto(`/login#reset=${TOKEN}`);
  await expect(page.getByRole('dialog', { name: 'Sign in to Koott' })).toBeFocused();
  const tabTo = async (locator) => {
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab');
      if (await locator.evaluate((el) => el === document.activeElement)) return;
    }
    throw new Error('Tab does not reach it');
  };
  await tabTo(newPassword(page));
  await page.keyboard.type(PASSWORD);
  await tabTo(panel(page).getByPlaceholder('Confirm new password'));
  await page.keyboard.type(PASSWORD);
  await page.keyboard.press('Enter');
  await expect(panel(page).getByPlaceholder('Email', { exact: true })).toBeFocused();
  expect(sent(api)).toHaveLength(1);
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Enter your WhatsApp number' })).toBeVisible();
  nothingOdd(api);
});

test('an empty, a cut and a very long token; a second link in the same tab; a reload', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL, overrides: { [RESET]: done } });
  const long = 'x'.repeat(4000);
  await page.goto('/login#reset=');
  for (const [i, next] of ['cut', long, TOKEN].entries()) {
    await expect(panel(page).getByRole('alert')).toHaveText('This link is not valid or has expired. Use “Forgot password?” to get a new code.');
    await expect(button(page, 'Forgot password?')).toBeFocused();
    await expect(page).toHaveURL(`${baseURL}/login`);
    if (!i) await picture(page, 'link-7-not-valid');
    expect(await page.content()).not.toContain(long);
    await page.evaluate((hash) => { window.location.hash = hash; }, `#reset=${next}`);
    if (next !== TOKEN) await page.waitForTimeout(300);
  }
  await expect(newPassword(page)).toBeVisible();
  expect(sent(api)).toEqual([]);

  await page.evaluate((hash) => { window.location.hash = hash; }, `#reset=${OTHER}`);
  await expect(page).toHaveURL(`${baseURL}/login`);
  await page.waitForTimeout(300);
  await save(page);
  await expect(emailSignIn(page)).toBeVisible();
  expect(sent(api).map((b) => b.token)).toEqual([OTHER]);

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Enter your WhatsApp number' })).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
  nothingOdd(api);
});

test('signed in here with the same account: ends at the email sign-in, not on Home', async ({ page, baseURL }) => {
  const endAll = (ctx) => {
    ctx.state.revoked = new Set([sessionUserOf(ctx).token]);
    return done(ctx);
  };
  const { api } = await startJourney(page, { baseURL, signedIn: true, overrides: { [RESET]: endAll } });
  await page.goto(`/login#reset=${TOKEN}`);
  await save(page);
  await expect(emailSignIn(page)).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('userData'))).toBeNull();
  await button(page, 'Close').click();
  await page.waitForTimeout(1000);
  await expect(page).toHaveURL(`${baseURL}/login`);
  expect(await page.evaluate(() => localStorage.getItem('auth_error'))).toBeNull();
  nothingOdd(api);
});

test('signed in here as a different person: not sent on before the end, and still signed in', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL, signedIn: true, overrides: { [RESET]: done } });
  await page.goto(`/login?next=%2Ffaq#reset=${TOKEN}`);
  await expect(newPassword(page)).toBeVisible();
  await expect.poll(() => api.requests.some((r) => r.path === '/auth/profile')).toBe(true);
  await page.waitForTimeout(1000);
  await save(page);
  await expect(emailSignIn(page)).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(page).toHaveURL(`${baseURL}/login?next=%2Ffaq`);
  await button(page, 'Close').click();
  await expect(page).toHaveURL(`${baseURL}/faq`);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('userData'))?.role)).toBe('client');
  nothingOdd(api);
});

/** How a person gets a second link into the same tab, and how the form before it went. */
const without = (page) => page.addInitScript(() => { Object.defineProperty(window, 'navigation', { value: undefined }); });
const close = {
  'open still': async () => {},
  '✕': async (page) => { await button(page, 'Close').click(); },
  Back: async (page) => { await page.goBack(); },
  'Back and Forward': async (page) => { await page.goBack(); await expect(panel(page)).toHaveCount(0); await page.goForward(); },
};
for (const typed of [true, false]) {
  for (const api of ['with', 'without']) {
    test(`a second link in the same tab, ${typed ? 'typed or pasted' : 'by a script'}, ${api} the Navigation API: its form opens, whatever became of the first`, async ({ page, baseURL }) => {
      if (api === 'without') await without(page);
      const { api: backend } = await startJourney(page, { baseURL, overrides: { [RESET]: done } });
      await page.goto('/login');
      const openLink = (token) => (typed ? page.goto(`/login#reset=${token}`)
        : page.evaluate((hash) => { window.location.hash = hash; }, `#reset=${token}`));
      await openLink(TOKEN);
      for (const [way, leave] of Object.entries(close)) {
        await expect(newPassword(page), way).toBeVisible();
        await leave(page);
        if (way !== 'open still') await expect(panel(page), way).toHaveCount(0);
        await openLink(OTHER);
        await page.waitForTimeout(400); // for whatever would close it again
        await expect(newPassword(page), way).toBeVisible();
        await expect(page).toHaveURL(`${baseURL}/login`);
      }
      // After the ordinary email form too, and Back closes the new one and stays here.
      await button(page, 'Close').click();
      await page.getByRole('button', { name: 'Try another way' }).click();
      await page.getByRole('button', { name: 'Try another way' }).click();
      await button(page, 'Close').click();
      await openLink(OTHER);
      await page.waitForTimeout(400);
      await expect(newPassword(page)).toBeVisible();
      await page.goBack();
      await expect(panel(page)).toHaveCount(0);
      await expect(page).toHaveURL(`${baseURL}/login`);
      expect(sent(backend)).toEqual([]);
      nothingOdd(backend);
    });
  }
}

test('while the reset runs nothing closes the form; koott-b is busy: its words, and the form stays', async ({ page, baseURL }) => {
  const message = 'Many people are signing in right now. Please try again in a few seconds.';
  const overrides = { [RESET]: (ctx) => ctx.raw(503, { success: false, message, code: 'PASSWORDS_BUSY' }) };
  const { api } = await startJourney(page, { baseURL, signedIn: true, overrides });
  let answer;
  const held = new Promise((r) => { answer = r; });
  await page.route('**/api/auth/reset-password', async (route) => { await held; await route.fallback(); });
  await page.goto('/faq');
  await page.goto(`/login?next=%2Ffaq#reset=${TOKEN}`);
  await save(page);
  await expect(button(page, 'Resetting…')).toBeVisible();
  await expect(button(page, 'Close')).toBeDisabled();
  await expect(button(page, 'Back to login')).toBeDisabled();
  await page.keyboard.press('Escape');
  await panel(page).click({ position: { x: 4, y: 4 } });
  await page.goBack();
  await page.goBack();
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(`${baseURL}/login?next=%2Ffaq`);
  await expect(newPassword(page)).toHaveValue(PASSWORD);
  await picture(page, 'link-8-running');
  expect(sent(api)).toEqual([]);
  answer();
  await expect(panel(page).getByRole('alert')).toHaveText(message);
  await expect(newPassword(page)).toHaveValue(PASSWORD);
  await picture(page, 'link-9-busy');
  overrides[RESET] = done;
  await button(page, 'Reset Password').click();
  await expect(emailSignIn(page)).toBeVisible();
  await page.goBack(); // now Back closes it, and the person signed in here goes on
  await expect(page).toHaveURL(`${baseURL}/faq`);
  nothingOdd(api);
});

for (const way of ['typed', 'by script']) {
  test(`a link opened where /login is already open (${way}): Back during a slow answer keeps the form and its result`, async ({ page, baseURL }) => {
    const { api } = await startJourney(page, { baseURL, overrides: { [RESET]: done } });
    let answer;
    const held = new Promise((r) => { answer = r; });
    await page.route('**/api/auth/reset-password', async (route) => { await held; await route.fallback(); });
    await page.goto('/faq');
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Enter your WhatsApp number' })).toBeVisible();
    await page.evaluate(() => { window.samePage = true; });
    if (way === 'typed') await page.goto(`/login#reset=${TOKEN}`);
    else await page.evaluate((token) => { window.location.hash = `reset=${token}`; }, TOKEN);
    await save(page);
    await expect(button(page, 'Resetting…')).toBeVisible();
    for (let i = 0; i < 3; i += 1) {
      await page.goBack();
      await page.waitForTimeout(300);
      await expect(page).toHaveURL(`${baseURL}/login`);
      await expect(newPassword(page)).toHaveValue(PASSWORD);
    }
    expect(await page.evaluate(() => window.samePage), 'the page was not loaded again').toBe(true);
    answer();
    await expect(panel(page).getByRole('status')).toHaveText('Password reset successfully! You can now log in.');
    await expect(emailSignIn(page)).toBeVisible();
    expect(sent(api)).toHaveLength(1);
    nothingOdd(api);
  });
}

for (const width of [390, 1280]) {
  test(`a reload loses the link: one line asks for it again, until the form is closed @ ${width}`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 844 });
    const { api } = await startJourney(page, { baseURL });
    await page.goto(`/login#reset=${TOKEN}`);
    const line = panel(page).getByText('Please open the link in your email again.', { exact: true });
    await expect(newPassword(page)).toBeVisible();
    for (let i = 0; i < 2; i += 1) {
      await page.reload();
      await expect(line).toBeVisible();
      await expect(newPassword(page)).toHaveCount(0);
      expect(await page.evaluate(() => JSON.stringify([window.history.state, { ...sessionStorage }, { ...localStorage }]))).not.toContain(TOKEN);
    }
    await accessible(page, 0);
    await picture(page, 'link-10-reloaded');
    // The link again: its form. Closed: a reload says nothing.
    await page.goto(`/login#reset=${TOKEN}`);
    await expect(newPassword(page)).toBeVisible();
    await expect(line).toHaveCount(0);
    await button(page, 'Close').click();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Enter your WhatsApp number' })).toBeVisible();
    await expect(panel(page)).toHaveCount(0);
    nothingOdd(api);
  });
}
