// Journey 1: log in with phone and code (EXPERIENCE.md › Key flows, Flow 1 step 4).
// Through the real sheet, not signIn(): Home → Log in → WhatsApp number → Continue →
// six digits → signed in as the fixture client, and Home says so.
// Story 3.4: the same flow as the full page /login, for a sign-in link opened as the
// first Koott page in the tab (and direct links); inside Koott the sheet opens as before.

import { expect, test } from '@playwright/test';
import { LOGIN_CODE, LOGIN_PHONE } from '../support/mock/fixtures/auth.mjs';
import { NEW_PHONE, onScreenKeyboard } from './support/keyboard.mjs';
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
    await expect(sheet.getByRole('heading', { name: 'Enter your WhatsApp number' })).toBeVisible();
    await scanScreen(page, 'Login sheet · phone', { include: '[role="dialog"]' });
  });

  await test.step('Enter the WhatsApp number and get a code', async () => {
    await sheet.getByRole('textbox', { name: /WhatsApp number/ }).fill(LOGIN_PHONE);
    await sheet.getByRole('button', { name: 'Continue' }).click();
    await expect(sheet.getByRole('heading', { name: 'Enter verification code' })).toBeVisible();
    await expect(sheet.getByText(/We’ve sent a 6-digit code to \+91 98765 43210 via WhatsApp\./)).toBeVisible();
    expect(api.requests.find((r) => r.path === '/phone-verification/send')?.body).toMatchObject({ phone: '+919876543210', channel: 'whatsapp' });
    await scanScreen(page, 'Login sheet · code', { include: '[role="dialog"]' });
  });

  await test.step('A wrong code is refused', async () => {
    await sheet.getByRole('textbox', { name: 'Digit 1 of 6' }).pressSequentially('111111');
    await expect(sheet.getByRole('alert')).toContainText('That code does not match');
  });

  await test.step('The right code signs the client in', async () => {
    // Typing again clears the red boxes and starts a fresh code.
    await sheet.getByRole('textbox', { name: 'Digit 1 of 6' }).pressSequentially(LOGIN_CODE);
    await expect(sheet).toBeHidden();
    // Home reloads signed in: the hero's Log in has become My sessions.
    await expect(page.getByRole('button', { name: 'My sessions', exact: true })).toBeVisible();
    const verify = api.requests.filter((r) => r.path === '/phone-verification/verify');
    expect(verify.at(-1)?.body).toMatchObject({ phone: '+919876543210', code: LOGIN_CODE });
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('userData') || 'null'));
    expect(stored).toMatchObject({ role: 'client', email: 'asha.menon@e2e.test' });
    // Story 3.4: the sheet's buttons are the shared Button, whose busy state react-aria
    // announces through its live region (an empty role="img" node labelled by the
    // button). The node stays 7 s after the sheet has gone, pointing at a button no
    // longer there; scan Home once react-aria has removed it.
    await expect(page.locator('[data-live-announcer] [role="img"]')).toHaveCount(0, { timeout: 10_000 });
    await scanScreen(page, 'Home · signed in');
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('a sign-in link as the first page: the full-page /login, then on to next', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL });

  await test.step('?login=1 in a new tab shows /login, keeping next', async () => {
    await page.goto('/?login=1&next=%2Ffaq');
    await expect(page).toHaveURL(`${baseURL}/login?next=%2Ffaq`);
    await expect(page.getByRole('heading', { name: 'Enter your WhatsApp number' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Koott' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await scanScreen(page, 'Login page · phone');
  });

  await test.step('the number and the code sign the client in, and go on to next', async () => {
    await page.getByRole('textbox', { name: /WhatsApp number/ }).fill(LOGIN_PHONE);
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('heading', { name: 'Enter verification code' })).toBeVisible();
    // The Continue button that asked for the code is gone, but its busy node stays 7 s in
    // react-aria's live region (as in the sheet's journey above). react-aria adds the
    // first one 100 ms late, so see it come before waiting for it to go.
    const busyNode = page.locator('[data-live-announcer] [role="img"]');
    await expect(busyNode).toHaveCount(1);
    await expect(busyNode).toHaveCount(0, { timeout: 10_000 });
    await scanScreen(page, 'Login page · code');
    await page.getByRole('textbox', { name: 'Digit 1 of 6' }).pressSequentially(LOGIN_CODE);
    await expect(page).toHaveURL(`${baseURL}/faq`);
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('userData') || 'null'));
    expect(stored).toMatchObject({ role: 'client' });
    expect(api.requests.filter((r) => r.path === '/phone-verification/verify').at(-1)?.body)
      .toMatchObject({ phone: '+919876543210', code: LOGIN_CODE });
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('/login: Back goes Home on a fresh visit; the email form; ?login=1 inside Koott opens the sheet', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL });

  await test.step('"Try another way" twice opens the email form; phone instead closes it', async () => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Try another way' }).click();
    await expect(page.getByRole('heading', { name: 'Enter your phone number' })).toBeVisible();
    await page.getByRole('button', { name: 'Try another way' }).click();
    await expect(page.getByPlaceholder('Password', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Sign in with your phone instead' }).click();
    await expect(page.getByPlaceholder('Password', { exact: true })).toBeHidden();
    await expect(page).toHaveURL(`${baseURL}/login`);
  });

  await test.step('Back with no Koott page behind it goes to Home, not off the site', async () => {
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page).toHaveURL(`${baseURL}/`);
    await expect(page.getByText('Meera Nair', { exact: true }).first()).toBeVisible();
  });

  await test.step('a sign-in link from another Koott page opens the sheet in place', async () => {
    await page.goto('/faq?login=1');
    await expect(page.getByRole('dialog', { name: 'Sign in to Koott' })).toBeVisible();
    await expect(page).toHaveURL(`${baseURL}/faq`);
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

// "A little about you" on a phone (D4.1; the user's answer of 22 Dec 2026): with the
// keyboard down the sheet is as tall as its content; with it up the sheet takes the
// whole space left, the field in use and Continue both in sight, Continue just above
// the keyboard. Both ways phones make room: Android shrinks the page, iOS covers it.
for (const { size, keyboard } of [
  { size: { width: 390, height: 844 }, keyboard: 336 },
  { size: { width: 360, height: 640 }, keyboard: 270 },
]) {
  for (const os of ['android', 'ios']) {
    test(`"A little about you" with the ${os} keyboard down and up @ ${size.width}x${size.height}`, async ({ page, baseURL }) => {
      await page.setViewportSize(size);
      const kb = await onScreenKeyboard(page, os);
      const { api } = await startJourney(page, { baseURL });
      await page.goto('/');
      await page.getByRole('button', { name: 'Log in', exact: true }).click();
      const sheet = page.getByRole('dialog', { name: 'Sign in to Koott' });
      await sheet.getByRole('textbox', { name: /WhatsApp number/ }).fill(NEW_PHONE);
      await sheet.getByRole('button', { name: 'Continue' }).click();
      await sheet.getByRole('textbox', { name: 'Digit 1 of 6' }).pressSequentially(LOGIN_CODE);
      await expect(sheet.getByRole('heading', { name: 'A little about you' })).toBeVisible();

      const box = (locator) => locator.evaluate((el) => {
        const { top, bottom } = el.getBoundingClientRect();
        return { top, bottom };
      });
      const panel = page.locator('[data-k-sheet]');
      const cont = sheet.getByRole('button', { name: 'Continue' });
      const contact = sheet.getByLabel('Contact number');

      const down = async () => {
        // The page grows back a frame before the sheet takes its own height again.
        await expect.poll(async () => (await box(panel)).top, 'the page shows above the sheet').toBeGreaterThanOrEqual(Math.floor(size.height * 0.08));
        const s = await box(panel);
        expect(s.bottom).toBe(size.height);
        expect(size.height - (await box(cont)).bottom, 'the space under Continue (D10.1)').toBe(12);
        // As tall as its content: no gap opens between the last field and Continue.
        if (s.top > size.height * 0.08 + 1) expect((await box(cont)).top - (await box(contact)).bottom).toBeLessThanOrEqual(48);
      };
      await test.step('keyboard down: as tall as its content', down);

      for (const name of ['Your name', 'Email']) {
        await test.step(`keyboard up in "${name}": the field and Continue in sight`, async () => {
          const field = sheet.getByRole('textbox', { name });
          await field.focus();
          await kb.up(keyboard);
          const visible = size.height - keyboard;
          await expect.poll(async () => box(panel)).toEqual({ top: 0, bottom: visible });
          expect((await box(cont)).bottom).toBe(visible - 12);
          await expect.poll(async () => (await box(field)).bottom).toBeLessThanOrEqual((await box(cont)).top);
          expect((await box(field)).top).toBeGreaterThanOrEqual(0);
          await expect(sheet.getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 });
        });
        await kb.down();
        await test.step('keyboard down again', down);
      }
      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    });
  }
}
