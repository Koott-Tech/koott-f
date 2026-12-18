// Story 3.12 (R3; UX-20, EX-13): Back always stays in Koott, at 390 and 1280, on
// the mock backend.
//
//   1. Opened in a fresh tab (no history; an arrival from a shared link), each
//      screen's own back button lands on its fallback inside Koott, with a
//      replace: the profile on the listing, booking's first step and closing its
//      number check on the therapist's profile, Session details on My sessions,
//      Refund details on Refunds.
//   2. Reached by moving inside Koott, the same buttons go back one step.
//   3. With a sheet open, the browser's Back closes it and the page and its
//      address stay; the next Back leaves the page as it would have without the
//      sheet. A sheet closed by its button, Esc or the veil leaves no extra step.
//
// Each fresh-tab case opens its own tab in one browser context, so it starts
// with no history at all.

import { expect, test } from '@playwright/test';
import { REFUND_ID, SESSION_ID } from '../support/mock/fixtures/client.mjs';
import { THERAPIST_SLUG } from '../support/mock/fixtures/therapists.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const PROFILE = `/service-page/${THERAPIST_SLUG}`;
const BOOK = `/book/${THERAPIST_SLUG}`;
const LISTING = '/book-malayali-psychologists';

/** The page's history, as the Navigation API sees it (this site's entries only). */
const historyOf = (page) => page.evaluate(() => ({
  index: window.navigation?.currentEntry?.index ?? null,
  length: window.navigation?.entries?.().length ?? null,
}));

/** A tab with no history at all, at `path`. */
async function freshTab(context, path) {
  const tab = await context.newPage();
  await tab.goto(path);
  expect(await historyOf(tab), `${path} opens with no history`).toEqual({ index: 0, length: 1 });
  return tab;
}

/**
 * After its back button: on `path`, and the tab still has no step back (it was a
 * replace). A sheet's own entry, popped first, may stay as a forward entry.
 */
async function landsOn(tab, path) {
  await expect(tab).toHaveURL((u) => u.pathname === path);
  await expect.poll(() => historyOf(tab).then((h) => h.index)).toBe(0);
}

const BACK = (tab) => tab.getByRole('button', { name: 'Go back' }).first();
const openConcern = async (tab) => {
  await tab.getByRole('button', { name: 'Anxiety', exact: true }).first().click();
  const sheet = tab.getByRole('dialog', { name: 'Anxiety' });
  await expect(sheet).toBeVisible();
  return sheet;
};

for (const width of [390, 1280]) {
  test.describe(`Back stays in Koott at ${width}`, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } });

    test(`fresh tabs: each back button lands on its fallback at ${width}`, async ({ context, baseURL }) => {
      const { api } = await startJourney(context, { baseURL, signedIn: true });

      await test.step('the profile → the listing', async () => {
        const tab = await freshTab(context, PROFILE);
        await expect(tab.getByRole('heading', { level: 1 })).toHaveText('Meera Nair');
        await BACK(tab).click();
        await landsOn(tab, LISTING);
        await tab.close();
      });

      await test.step("booking's first step → the therapist's profile", async () => {
        const tab = await freshTab(context, BOOK);
        await expect(tab.getByRole('heading', { name: 'What kind of session are you looking for?' })).toBeVisible();
        await tab.getByRole('button', { name: 'Back', exact: true }).click();
        await landsOn(tab, PROFILE);
        await tab.close();
      });

      await test.step('Session details → My sessions', async () => {
        const tab = await freshTab(context, `/profile/sessions/${SESSION_ID}`);
        await expect(tab.getByRole('button', { name: 'Session options' })).toBeVisible();
        // A booked session's back control is the hero's ✕ ("Close"); it follows the same rule.
        await tab.getByRole('button', { name: /^(Go back|Close)$/ }).first().click();
        await landsOn(tab, '/profile/sessions');
        await tab.close();
      });

      await test.step('Refund details → Refunds', async () => {
        const tab = await freshTab(context, `/profile/refunds/${REFUND_ID}`);
        await expect(tab.getByRole('heading', { name: 'Refund completed' })).toBeVisible();
        await BACK(tab).click();
        await landsOn(tab, '/profile/refunds');
        await tab.close();
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });

    test(`fresh tab, signed out: closing booking's number check lands on the profile at ${width}`, async ({ context, baseURL }) => {
      const { api } = await startJourney(context, { baseURL });
      const tab = await freshTab(context, BOOK);
      const sheet = tab.getByRole('dialog', { name: /WhatsApp number/ });
      await expect(sheet).toBeVisible();
      await sheet.getByRole('button', { name: 'Close' }).click();
      await landsOn(tab, PROFILE);
      await expect(tab.getByRole('heading', { level: 1 })).toHaveText('Meera Nair');

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    });

    test(`inside Koott: Back returns to the screen before at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL, signedIn: true });

      await test.step('Home → profile → booking, then Back, Back', async () => {
        await page.goto('/');
        await page.locator(`a[href="${PROFILE}"]`).first().click();
        await expect(page).toHaveURL((u) => u.pathname === PROFILE);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Meera Nair');
        // D3.3: Book opens booking on the date step; its Back is still the profile.
        await page.getByRole('button', { name: 'Book a session' }).first().click();
        await expect(page.getByRole('heading', { name: 'Select slot' })).toBeVisible();
        await page.getByRole('button', { name: 'Back', exact: true }).click();
        await expect(page).toHaveURL((u) => u.pathname === PROFILE);
        await BACK(page).click();
        await expect(page).toHaveURL((u) => u.pathname === '/');
      });

      await test.step('Payments → Session details, then Back', async () => {
        await page.goto('/profile/payments');
        await page.getByRole('button', { name: 'View Details' }).first().click();
        await expect(page).toHaveURL(/\/profile\/sessions\/[^/]+$/);
        const back = page.getByRole('button', { name: /^(Go back|Close)$/ }).first();
        await expect(back).toBeVisible();
        await back.click();
        await expect(page).toHaveURL((u) => u.pathname === '/profile/payments');
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    });

    test(`the browser's Back closes an open sheet first at ${width}`, async ({ page, baseURL }) => {
      const { api } = await startJourney(page, { baseURL, signedIn: true });

      await test.step("the profile's concern sheet: Back closes it and stays; the next Back goes Home", async () => {
        await page.goto('/');
        await page.locator(`a[href="${PROFILE}"]`).first().click();
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Meera Nair');
        const before = await historyOf(page);
        const sheet = await openConcern(page);
        await page.goBack();
        await expect(sheet).toBeHidden();
        await expect(page).toHaveURL((u) => u.pathname === PROFILE);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Meera Nair');
        expect((await historyOf(page)).index).toBe(before.index);
        await page.goBack();
        await expect(page).toHaveURL((u) => u.pathname === '/');
      });

      await test.step('closed by its ✕ or Esc, a sheet leaves no extra Back step', async () => {
        await page.locator(`a[href="${PROFILE}"]`).first().click();
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Meera Nair');
        let sheet = await openConcern(page);
        await sheet.getByRole('button', { name: 'Close' }).last().click(); // its ✕ (the veil is the first)
        await expect(sheet).toBeHidden();
        sheet = await openConcern(page);
        await page.keyboard.press('Escape');
        await expect(sheet).toBeHidden();
        await page.goBack();
        await expect(page).toHaveURL((u) => u.pathname === '/');
      });

      await test.step("booking's review: Back closes the edit sheet and keeps the step; the next Back leaves booking", async () => {
        await page.goto(PROFILE);
        // D3.3: Book opens the date step; the plan follows the time.
        await page.getByRole('button', { name: 'Book a session' }).first().click();
        await page.getByRole('group', { name: 'Free start times' }).getByRole('button', { name: '3:00 PM' }).click();
        await page.getByRole('button', { name: /^3 sessions/ }).click();
        await page.getByRole('button', { name: 'Video call' }).click();
        await page.getByRole('button', { name: 'Continue' }).click();
        const review = page.getByRole('heading', { name: 'Review and pay' });
        await expect(review).toBeVisible();
        await page.getByRole('button', { name: /^Mode/ }).click();
        const edit = page.getByRole('dialog', { name: 'How would you like to talk?' });
        await expect(edit).toBeVisible();
        await page.goBack();
        await expect(edit).toBeHidden();
        await expect(review).toBeVisible();
        await expect(page).toHaveURL((u) => u.pathname === BOOK);
        await page.goBack();
        await expect(page).toHaveURL((u) => u.pathname === PROFILE);
      });

      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
    });
  });
}
