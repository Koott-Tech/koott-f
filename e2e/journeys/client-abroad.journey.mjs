// Journey: a client whose browser is in another zone. koott-b's days and times are India's,
// and Booking opens in IST: the two shortcuts into it say the day and time Booking then shows.
// The clock is Tue 8 Dec 2026, 10:00 in India: Monday 23:30 in New York, Tuesday 17:30 in Auckland.

import { expect, test } from '@playwright/test';
import { followUpSuggestion } from '../support/mock/fixtures/client.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const MEERA = followUpSuggestion().therapist;
const NEXT = { date: '2026-12-09', time: '10:30:00', startsAt: '2026-12-09T05:00:00.000Z' }; // midnight in New York, 18:00 in Auckland

/** From the plan step on to Review, which says the day and time booked, in IST. */
async function heldInBooking(page) {
  await expect(page.getByRole('heading', { name: 'Select session plan' })).toBeVisible();
  await page.getByRole('tab', { name: 'Single' }).click();
  await page.getByRole('button', { name: /^1 session\b/ }).click();
  await page.getByRole('tab', { name: 'Online' }).click();
  await page.getByRole('button', { name: 'Video call' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('button', { name: /Date 9 Dec, 2026 Time IST 10:30 AM - 11:20 AM/ })).toBeVisible();
}

for (const timezoneId of ['America/New_York', 'Pacific/Auckland']) {
  test.describe(timezoneId, () => {
    test.use({ timezoneId });

    test('"Book your next session" on Home: the button and Booking say the same day and time', async ({ page, baseURL }) => {
      const overrides = { 'GET /clients/follow-up': followUpSuggestion };
      const { api } = await startJourney(page, { baseURL, signedIn: true, overrides });
      await page.goto('/');
      const sheet = page.getByRole('dialog', { name: 'Book your next session with Meera?' });
      await expect(sheet.getByRole('link', { name: 'Book Today, 6:00 PM' })).toBeVisible();
      await sheet.getByRole('button', { name: /^Tomorrow\s*10:30 AM$/ }).click();
      await sheet.getByRole('link', { name: 'Book Tomorrow, 10:30 AM' }).click();
      await expect(page).toHaveURL((u) => u.searchParams.get('date') === NEXT.date && u.searchParams.get('time') === NEXT.time);
      await heldInBooking(page);
      expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
    });

    test('"Continue your booking": the card says the day and time the booking goes on with', async ({ page, baseURL }) => {
      await startJourney(page, { baseURL, signedIn: true });
      await page.addInitScript(([id, slot]) => localStorage.setItem('koott_booking_draft', JSON.stringify({
        slug: 'meera-nair', therapistId: id, therapist: { name: 'Meera Nair' }, kind: 'individual', slot, step: 2, updatedAt: Date.now(),
      })), [MEERA.id, NEXT]);
      await page.goto('/anxiety-treatment');
      const card = page.locator('[data-resume-card]');
      await expect(card).toContainText(/Wed,? 9 Dec/);
      await expect(card).toContainText(/10:30\sam/i);
      await card.getByRole('link', { name: /Continue/ }).click();
      await expect(page).toHaveURL(/\/book\/meera-nair\?resume=1/);
      await heldInBooking(page);
    });
  });
}
