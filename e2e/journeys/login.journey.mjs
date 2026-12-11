// Journey 1: log in with phone and code (EXPERIENCE.md › Key flows, Flow 1 step 4).
// Through the real sheet, not signIn(): Home → Log in → WhatsApp number → Get code →
// six digits → signed in as the fixture client, and Home says so.

import { expect, test } from '@playwright/test';
import { LOGIN_CODE, LOGIN_PHONE } from '../support/mock/fixtures/auth.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

test('log in with phone and code', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL });

  await test.step('Home loads, signed out', async () => {
    await page.goto('/');
    await expect(page.getByText('Meera Nair', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeVisible();
    await scanScreen(page, 'Home');
  });

  const sheet = page.getByRole('dialog', { name: 'Sign in to Koott' });

  await test.step('Log in opens the phone sheet', async () => {
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await expect(sheet.getByRole('heading', { name: 'Enter your phone number' })).toBeVisible();
    await scanScreen(page, 'Login sheet · phone', { include: '[role="dialog"]' });
  });

  await test.step('Enter the WhatsApp number and get a code', async () => {
    await sheet.getByRole('textbox', { name: /WhatsApp number/ }).fill(LOGIN_PHONE);
    await sheet.getByRole('button', { name: 'Get code' }).click();
    await expect(sheet.getByRole('heading', { name: 'Enter verification code' })).toBeVisible();
    await expect(sheet.getByText(/6-digit code sent to \+91 98765 43210 on WhatsApp/)).toBeVisible();
    expect(api.requests.find((r) => r.path === '/phone-verification/send')?.body).toMatchObject({ phone: '+919876543210', channel: 'whatsapp' });
    await scanScreen(page, 'Login sheet · code', { include: '[role="dialog"]' });
  });

  await test.step('A wrong code is refused', async () => {
    await sheet.getByRole('textbox', { name: 'Digit 1' }).pressSequentially('111111');
    await expect(sheet.getByRole('alert')).toContainText('That code does not match');
  });

  await test.step('The right code signs the client in', async () => {
    // Typing again clears the red boxes and starts a fresh code.
    await sheet.getByRole('textbox', { name: 'Digit 1' }).pressSequentially(LOGIN_CODE);
    await expect(sheet).toBeHidden();
    // Home reloads signed in: the hero's Log in has become My sessions.
    await expect(page.getByRole('button', { name: 'My sessions', exact: true })).toBeVisible();
    const verify = api.requests.filter((r) => r.path === '/phone-verification/verify');
    expect(verify.at(-1)?.body).toMatchObject({ phone: '+919876543210', code: LOGIN_CODE });
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('userData') || 'null'));
    expect(stored).toMatchObject({ role: 'client', email: 'asha.menon@e2e.test' });
    await scanScreen(page, 'Home · signed in');
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});
