// Back never goes round in circles (1 Jan 2027).
//
// A sheet keeps one extra history entry (lib/sheetHistory). When the app then puts another page in
// the place of the one that had the sheet (after signing in, after a booking), the old page used to
// stay one step below: Back opened /login, which sent a signed-in client straight on again, or
// opened a booking that was already paid.

import { expect, test } from '@playwright/test';
import { LOGIN_CODE, LOGIN_PHONE } from '../support/mock/fixtures/auth.mjs';
import { THERAPISTS, THERAPIST_SLUG, slugOf } from '../support/mock/fixtures/therapists.mjs';
import { expectTicket, pickKind, pickPlan, pickTime, reviewPart } from './support/book.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const PROFILE = `/service-page/${THERAPIST_SLUG}`;
const BOOK = `/book/${THERAPIST_SLUG}`;

/** Browser Back until the tab's first page, and the path each one showed once it settled. */
async function walkBack(page, most = 8) {
  const seen = [];
  for (let i = 0; i < most; i += 1) {
    if (await page.evaluate(() => !window.navigation.canGoBack)) break;
    await page.evaluate(() => window.history.back());
    await page.waitForTimeout(1500);
    seen.push(new URL(page.url()).pathname);
  }
  return seen;
}

test('after signing in on /login, Back does not return to it', async ({ page, baseURL }) => {
  await startJourney(page, { baseURL });
  await page.goto('/faq');
  await page.goto('/login?next=%2Fprofile');
  // The other ways to sign in open over the page, and are closed again.
  await page.getByRole('button', { name: /^Try another way/ }).first().click();
  await expect(page.getByRole('textbox', { name: /^Mobile number/ })).toBeVisible();
  await page.getByRole('button', { name: /^Try another way/ }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('textbox', { name: /number \(/ }).fill(LOGIN_PHONE);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('textbox', { name: 'Digit 1 of 6' }).pressSequentially(LOGIN_CODE);
  await expect(page).toHaveURL((u) => u.pathname === '/profile');
  await page.waitForTimeout(1000);
  expect(await walkBack(page)).toEqual(['/faq']);
});

for (const how of ['browser', 'button']) {
  test(`after a booking, Back does not return to it (${how})`, async ({ page, baseURL }) => {
    await startJourney(page, { baseURL, signedIn: true, pack: false });
    await page.goto('/');
    await page.locator(`a[href="${PROFILE}"]`).first().click();
    await expect(page).toHaveURL((u) => u.pathname === PROFILE);
    await page.getByRole('button', { name: 'Book now' }).first().click();
    await pickKind(page);
    await pickTime(page);
    await pickPlan(page);
    await reviewPart(page, 'Meet on').click();
    await expect(page.getByRole('dialog', { name: 'How would you like to meet?' })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /^(Agree|Pay)/ }).click();
    await expectTicket(page);
    await page.getByRole('button', { name: 'View session' }).click();
    await expect(page).toHaveURL(/\/profile\/sessions\/[^/]+$/);
    await expect(page.getByRole('button', { name: 'Session options' })).toBeVisible();
    if (how === 'button') {
      await page.getByRole('link', { name: 'Help' }).or(page.getByRole('button', { name: 'Help' })).first().click();
      await page.waitForTimeout(1500);
      const seen = [];
      for (let i = 0; i < 6; i += 1) {
        const b = page.getByRole('button', { name: /^(Go back|Back)$/ }).first();
        if (!(await b.isVisible().catch(() => false))) break;
        await b.click();
        await page.waitForTimeout(1500);
        seen.push(new URL(page.url()).pathname);
      }
      expect(seen).not.toContain(BOOK);
      expect(new Set(seen).size, `no page twice: ${seen}`).toBe(seen.length);
    } else {
      const seen = await walkBack(page);
      expect(seen).not.toContain(BOOK);
      expect(seen.at(-1)).toBe('/');
    }
  });
}

test('Change therapist on Review: booked and paid with the new one, and Back goes round nowhere', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL, signedIn: true, pack: false });
  const arjun = THERAPISTS.find((t) => t.first_name === 'Arjun');
  const toReview = async () => {
    await page.goto('/');
    await page.goto(PROFILE);
    await page.getByRole('button', { name: 'Book now' }).first().click();
    await pickKind(page);
    await pickTime(page);
    await pickPlan(page);
    await page.getByRole('button', { name: /^Change therapist/ }).click();
    await expect(page.getByRole('heading', { name: 'Change therapist' })).toBeVisible();
    await page.getByRole('button', { name: /^Arjun Varma/ }).click();
    await expect(page.getByRole('heading', { name: 'Review and pay' })).toBeVisible();
    await expect(page).toHaveURL((u) => u.pathname === `/book/${slugOf(arjun)}`);
  };
  await test.step('Back leaves booking for the profile it began on', async () => {
    await toReview();
    expect((await walkBack(page)).slice(0, 2)).toEqual([PROFILE, '/']);
  });
  await test.step('The order is the new therapist\'s, at their price; after it, Back never returns to a booking', async () => {
    await toReview();
    await page.getByRole('button', { name: 'Agree & pay ₹1,200' }).click();
    await expectTicket(page);
    const order = api.requests.filter((r) => r.path === '/payment/create-order');
    expect(order).toHaveLength(1);
    expect(order[0].body).toMatchObject({ psychologistId: arjun.id, scheduledDate: '2026-12-08', scheduledTime: '15:00:00', amount: 1200 });
    await page.getByRole('button', { name: 'View session' }).click();
    await expect(page).toHaveURL(/\/profile\/sessions\/[^/]+$/);
    await page.waitForTimeout(1000);
    expect((await walkBack(page)).filter((p) => p.startsWith('/book/'))).toEqual([]);
  });
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
});

test('filters set in the list are still there after a profile and Back', async ({ page, baseURL }) => {
  await startJourney(page, { baseURL });
  await page.goto('/book-malayali-psychologists');
  await page.locator('[data-search-trigger]').first().click();
  await page.getByRole('searchbox').fill('Meera');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/q=Meera/i);
  const filtered = new URL(page.url()).search;
  await expect(page.locator('[data-search-trigger]').first()).toContainText('Meera');
  await page.locator(`a[href="${PROFILE}"]`).first().click();
  await expect(page).toHaveURL((u) => u.pathname === PROFILE);
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: 'Go back' }).first().click();
  await page.waitForTimeout(1500);
  expect(new URL(page.url()).search).toBe(filtered);
});

test('a page opened again after a reload leaves in one Back', async ({ page, baseURL }) => {
  await startJourney(page, { baseURL, signedIn: true, pack: false });
  await page.goto('/');
  await page.goto(PROFILE);
  await page.getByRole('button', { name: 'Anxiety', exact: true }).first().click();
  await expect(page.getByRole('dialog', { name: 'Anxiety' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Meera Nair');
  await page.getByRole('button', { name: 'Go back' }).first().click();
  await expect(page).toHaveURL((u) => u.pathname === '/');
});

test('the account screens go back one step at a time, each once', async ({ page, baseURL }) => {
  await startJourney(page, { baseURL, signedIn: true });
  await page.goto('/');
  await page.goto('/profile');
  await page.getByRole('link', { name: /My sessions/ }).or(page.getByRole('button', { name: /My sessions/ })).first().click();
  await expect(page).toHaveURL((u) => u.pathname === '/profile/sessions');
  // By its own name: the account page it is leaving has an options button too.
  await page.getByRole('button', { name: 'Session options' }).first().click();
  await page.getByRole('menuitem', { name: 'Reschedule' }).click();
  await expect(page.getByRole('dialog', { name: 'Move to' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('link', { name: 'Help' }).or(page.getByRole('button', { name: 'Help' })).first().click();
  await expect(page).toHaveURL((u) => u.pathname === '/profile/help');
  for (const path of ['/profile/sessions', '/profile', '/']) {
    await page.getByRole('button', { name: 'Go back' }).first().click();
    await expect(page).toHaveURL((u) => u.pathname === path);
  }
});
