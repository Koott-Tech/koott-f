// Journey 2: book and pay from a therapist profile to "You're booked"
// (EXPERIENCE.md › Key flows, Flow 1 steps 3–7, and its "Payment fails" path).
//
// The client is already signed in (journey 1 covers signing in). Razorpay's
// checkout is the test-mode stub: it hands back test ids for the order, and the
// mock's /payment/success creates the session, which then shows up in her
// sessions. The live screen's words for EXPERIENCE.md's "You're booked" are
// "Session booked" (BookingFlow, Figma "10 Booked"); the journey checks those.

import { expect, test } from '@playwright/test';
import { THERAPIST, THERAPIST_SLUG } from '../support/mock/fixtures/therapists.mjs';
import { BOOKED_SESSION_ID, ORDER_ID, PAYMENT_ID, TEST_KEY_ID, TEST_SIGNATURE } from '../support/mock/fixtures/payments.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

/** Profile → Book a session → type, plan, time, mode → Review and pay. */
async function chooseUpToReview(page) {
  await test.step('Therapist profile loads', async () => {
    await page.goto(`/service-page/${THERAPIST_SLUG}`);
    await expect(page.getByRole('heading', { name: 'Meera Nair' }).first()).toBeVisible();
    await scanScreen(page, 'Therapist profile');
  });

  await test.step('Book a session opens the booking flow', async () => {
    await page.getByRole('button', { name: 'Book a session' }).click();
    await expect(page).toHaveURL(new RegExp(`/book/${THERAPIST_SLUG}`));
    await expect(page.getByRole('heading', { name: 'What kind of session are you looking for?' })).toBeVisible();
    await scanScreen(page, 'Booking · session type');
  });

  await test.step('Choose Individual Therapy, then a single session', async () => {
    await page.getByRole('button', { name: 'Individual Therapy' }).click();
    await expect(page.getByRole('heading', { name: 'Select session plan' })).toBeVisible();
    await page.getByRole('tab', { name: 'Single' }).click();
    await scanScreen(page, 'Booking · plan');
    await page.getByRole('button', { name: '1 session ₹1,500' }).click();
  });

  await test.step('Choose the soonest time: today, 3:00 PM', async () => {
    await expect(page.getByRole('heading', { name: 'Select slot' })).toBeVisible();
    await page.getByRole('button', { name: 'Immediate Availability' }).click();
    await expect(page.getByRole('button', { name: 'Today, 3:00 PM' })).toBeVisible();
    await scanScreen(page, 'Booking · slot');
    await page.getByRole('button', { name: 'Today, 3:00 PM' }).click();
  });

  await test.step('Choose online, by video', async () => {
    await expect(page.getByRole('heading', { name: 'How would you like to talk?' })).toBeVisible();
    await scanScreen(page, 'Booking · mode');
    await page.getByRole('radio', { name: 'Online' }).click();
    await page.getByRole('radio', { name: 'Video call' }).click();
  });

  await test.step('Review shows what was chosen', async () => {
    await expect(page.getByRole('heading', { name: 'Review and pay' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Date and time Tue 8 Dec · 3:00 PM/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Plan Single session/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Your details Asha Menon/ })).toBeVisible();
    await scanScreen(page, 'Booking · review and pay');
  });
}

test('book and pay from a profile to "You\'re booked"', async ({ page, baseURL }) => {
  const { api, checkout } = await startJourney(page, { baseURL, signedIn: true });
  await chooseUpToReview(page);

  await test.step('Pay: an order, then Razorpay checkout (test mode)', async () => {
    await page.getByRole('button', { name: 'Pay ₹1,500' }).click();
    await expect.poll(() => checkout.opened()).toHaveLength(1);
    const [opened] = await checkout.opened();
    expect(opened).toMatchObject({ key: TEST_KEY_ID, order_id: ORDER_ID, amount: 150000, currency: 'INR' });
    const order = api.requests.find((r) => r.path === '/payment/create-order');
    expect(order?.body).toMatchObject({
      psychologistId: THERAPIST.id, scheduledDate: '2026-12-08', scheduledTime: '15:00:00', amount: 1500,
    });
    // The mode is chosen after the time; the order must still carry it (13.1 found
    // pay()'s useCallback dropping it).
    expect(order?.body).toMatchObject({ sessionMode: 'video', sessionPlace: 'online' });
  });

  await test.step('You\'re booked', async () => {
    await expect(page.getByText('Session booked', { exact: true })).toBeVisible();
    const success = api.requests.find((r) => r.path === '/payment/success');
    expect(success?.body).toEqual({ razorpay_order_id: ORDER_ID, razorpay_payment_id: PAYMENT_ID, razorpay_signature: TEST_SIGNATURE });
    await scanScreen(page, 'Booking · session booked');
  });

  await test.step('View my booking opens the new session', async () => {
    // The booked screen also carries on to the session by itself about 2 s after
    // the check lands (BookingFlow's 700 + 1400 ms timers, real time here). On a
    // slow CI runner the axe scan above can outlast that and the button is gone,
    // so it is clicked only while it is still there; the URL check below holds
    // either way.
    const viewBooking = page.getByRole('button', { name: 'View my booking' });
    if (await viewBooking.isVisible()) await viewBooking.click({ timeout: 5_000 }).catch(() => {});
    await expect(page).toHaveURL(new RegExp(`/profile/sessions/${BOOKED_SESSION_ID}`));
    await expect(page.getByText('Meera Nair').first()).toBeVisible();
    await expect(page.getByText(/3:00\s*PM/i).first()).toBeVisible();
    await scanScreen(page, 'Session details · new booking');
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('a failed payment offers Try again, then books', async ({ page, baseURL }) => {
  const { api, checkout } = await startJourney(page, { baseURL, signedIn: true, payment: 'fail' });
  await chooseUpToReview(page);

  await test.step('The card is declined: Payment didn\'t go through', async () => {
    await page.getByRole('button', { name: 'Pay ₹1,500' }).click();
    await expect(page.getByRole('heading', { name: 'Payment didn’t go through' })).toBeVisible();
    await expect(page.getByText('We are holding your slot')).toBeVisible();
    await expect.poll(() => api.requests.filter((r) => r.path === '/payment/failure').length).toBe(1);
    expect(api.requests.find((r) => r.path === '/payment/failure')?.body).toMatchObject({ razorpay_order_id: ORDER_ID });
    await scanScreen(page, 'Booking · payment failed');
  });

  await test.step('Try again pays, and the session is booked', async () => {
    await checkout.setOutcome('success');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByText('Session booked', { exact: true })).toBeVisible();
    expect(await checkout.opened()).toHaveLength(2);
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});
