// What koott-b's story 10.3 changes for the login sheets, on the mock backend:
//   - forgot password answers the same for every email (SB-21): an email with no
//     account goes on to the code step like any other, with no crash and no other
//     screen;
//   - the testing-phase phone code on a number that already has an account is refused
//     with 409 PHONE_NEEDS_REAL_CODE (SB-09): the sheet shows koott-b's message, as it
//     shows any refusal, and signs nobody in.

import { expect, test } from '@playwright/test';
import { FORGOT_PASSWORD_MESSAGE, LOGIN_CODE, LOGIN_PHONE } from '../support/mock/fixtures/auth.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const NEEDS_REAL_CODE = 'This number already has a Koott account. Please verify it with a real code to sign in, or log in with your email.';

test('forgot password with an email that has no account: the same code step as any email', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL });
  const sheet = page.getByRole('dialog', { name: 'Sign in to Koott' });
  for (const email of ['nobody-here@e2e.test', 'asha.menon@e2e.test']) {
    await page.goto('/');
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    // WhatsApp → text message → email and password → Forgot password?
    await sheet.getByRole('button', { name: 'Try another way' }).click();
    await sheet.getByRole('button', { name: 'Try another way' }).click();
    await page.getByRole('button', { name: 'Forgot password?' }).click();
    await page.getByPlaceholder('Email address', { exact: true }).fill(email);
    const answered = page.waitForResponse((r) => r.url().endsWith('/api/auth/forgot-password'));
    await page.getByRole('button', { name: 'Send OTP' }).click();
    const res = await answered;
    expect(res.status(), email).toBe(200);
    expect((await res.json()).message, email).toBe(FORGOT_PASSWORD_MESSAGE);
    // koott-f's own words after it, for every email (listed for copy review).
    await expect(page.getByText('OTP sent to your email address. Please check your inbox.')).toBeVisible();
    await expect(page.getByPlaceholder('OTP code (6 digits)')).toBeVisible();
  }
  expect(api.requests.filter((r) => r.path === '/auth/forgot-password').map((r) => r.body.email))
    .toEqual(['nobody-here@e2e.test', 'asha.menon@e2e.test']);
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('the testing-phase code on a number with an account: koott-b\'s message, nobody signed in', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, {
    baseURL,
    overrides: {
      // koott-b with PHONE_OTP_ANY_NUMBER on (story 10.3, requirement 1).
      'POST /phone-verification/verify': (ctx) => ctx.raw(409, { success: false, code: 'PHONE_NEEDS_REAL_CODE', message: NEEDS_REAL_CODE }),
    },
  });
  await page.goto('/');
  const sheet = page.getByRole('dialog', { name: 'Sign in to Koott' });
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await sheet.getByRole('textbox', { name: /WhatsApp number/ }).fill(LOGIN_PHONE);
  await sheet.getByRole('button', { name: 'Continue' }).click();
  await sheet.getByRole('textbox', { name: 'Digit 1 of 6' }).pressSequentially(LOGIN_CODE);
  await expect(sheet.getByRole('alert')).toHaveText(NEEDS_REAL_CODE);
  await expect(sheet).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('userData') || sessionStorage.getItem('userData'))).toBeNull();
  expect((await page.context().cookies()).find((c) => c.name === 'koott_session')).toBeUndefined();
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});
