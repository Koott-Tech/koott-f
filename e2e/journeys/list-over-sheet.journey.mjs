// A list opened from a sheet lies over it, and still does while it fades out after a choice.
// The second tap of a double tap lands there. It must not close the sheet below: on the
// booking page that ended the sign-up and left the page (lib/pressOutside).

import { expect, test } from '@playwright/test';
import { LOGIN_CODE } from '../support/mock/fixtures/auth.mjs';
import { NEW_PHONE } from './support/keyboard.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

/** Home → Log in → a new number → "A little about you". */
async function aboutYou(page, baseURL) {
  const { api } = await startJourney(page, { baseURL });
  await page.goto('/');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Sign in to Koott' });
  await sheet.getByRole('textbox', { name: /WhatsApp number/ }).fill(NEW_PHONE);
  await sheet.getByRole('button', { name: 'Continue' }).click();
  await sheet.getByRole('textbox', { name: 'Digit 1 of 6' }).pressSequentially(LOGIN_CODE);
  await expect(sheet.getByRole('heading', { name: 'A little about you' })).toBeVisible();
  await sheet.getByRole('textbox', { name: 'Your name' }).fill('Devi');
  return { api, sheet };
}

for (const { name, width, height } of [{ name: 'the list as a sheet', width: 390, height: 844 }, { name: 'the list as a menu', width: 1280, height: 800 }]) {
  test.describe(`${name} @${width}`, () => {
    test.use({ viewport: { width, height }, hasTouch: width < 600 });

    test('a double tap on a year', async ({ page, baseURL }) => {
      const { api, sheet } = await aboutYou(page, baseURL);
      await sheet.getByRole('button', { name: /Year of birth/ }).click();
      const option = page.getByRole('option').nth(3);
      const year = await option.textContent();
      await option.click({ trial: true }); // it stands still
      const { x, y } = await option.boundingBox();
      if (width < 600) {
        await page.touchscreen.tap(x + 30, y + 20);
        await page.touchscreen.tap(x + 30, y + 20);
      } else await page.mouse.dblclick(x + 30, y + 20);
      await expect(page.getByRole('option')).toHaveCount(0);
      await expect(sheet.getByRole('button', { name: /Year of birth/ })).toContainText(year);
      await expect(sheet.getByRole('textbox', { name: 'Your name' })).toHaveValue('Devi');
      expect(unexpectedMisses(api)).toEqual([]);
    });
  });
}
