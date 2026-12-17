// Journey 2: book and pay from a therapist profile to "Session booked"
// (EXPERIENCE.md › Key flows, Flow 1 steps 3–7, and its "Payment fails" path),
// on the 12 Dec booking (story 3.3): type → plan → slot → mode → Booking for →
// Review and pay. A second journey books for someone else, in person.
//
// The client is already signed in (journey 1 covers signing in). Razorpay's
// checkout is the test-mode stub: it hands back test ids for the order, and the
// mock's /payment/success creates the session, which then shows up in her
// sessions. The booked screen reads "Session booked" (Figma "10 Booked", B8;
// story 4.2) and moves on to the new session's page by itself. Times are
// Asia/Kolkata (the journeys' timezoneId); the order always carries IST values.

import { expect, test } from '@playwright/test';
import { SESSION_COOKIE, sessionToken } from '../support/mock/session.mjs';
import { USERS } from '../support/mockBackend.mjs';
import { THERAPIST, THERAPIST_SLUG, psychologistList } from '../support/mock/fixtures/therapists.mjs';
import {
  BOOKED_SESSION_ID, ORDER_ID, PAYMENT_ID, PRICE_NOT_SET_MESSAGE, TEST_KEY_ID, TEST_SIGNATURE,
} from '../support/mock/fixtures/payments.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

/**
 * Profile → Book a session → type, plan, today 3:00 PM (the strip), then the mode step.
 * `scan` is axe's scanScreen; a journey that walks the same screens again passes a
 * no-op, so each screen is counted once in the axe baseline.
 */
async function chooseUpToMode(page, { scan = scanScreen } = {}) {
  await test.step('Therapist profile loads', async () => {
    await page.goto(`/service-page/${THERAPIST_SLUG}`);
    await expect(page.getByRole('heading', { name: 'Meera Nair' }).first()).toBeVisible();
    await scan(page, 'Therapist profile');
  });

  await test.step('Book a session opens the booking flow', async () => {
    await page.getByRole('button', { name: 'Book a session' }).click();
    await expect(page).toHaveURL(new RegExp(`/book/${THERAPIST_SLUG}`));
    await expect(page.getByRole('heading', { name: 'What kind of session are you looking for?' })).toBeVisible();
    await scan(page, 'Booking · session type');
  });

  await test.step('Choose Individual therapy, then a single session', async () => {
    await page.getByRole('button', { name: 'Individual therapy' }).click();
    await expect(page.getByRole('heading', { name: 'Select session plan' })).toBeVisible();
    await page.getByRole('tab', { name: 'Single' }).click();
    await scan(page, 'Booking · plan');
    await page.getByRole('button', { name: /^1 session\b.*₹1,500/ }).click();
  });

  await test.step('Choose today, 3:00 PM from the strip', async () => {
    await expect(page.getByRole('heading', { name: 'Select slot' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Today\s*8 December$/ })).toHaveAttribute('aria-pressed', 'true');
    const times = page.getByRole('group', { name: 'Free start times' });
    await expect(times.getByRole('button', { name: '3:00 PM' })).toBeVisible();
    await scan(page, 'Booking · slot');
    await times.getByRole('button', { name: '3:00 PM' }).click();
  });

  await expect(page.getByRole('heading', { name: 'How would you like to talk?' })).toBeVisible();
}

/** Online by video, Booking for Myself, then Review and pay. */
async function chooseUpToReview(page, { scan = scanScreen } = {}) {
  await chooseUpToMode(page, { scan });

  await test.step('Choose online, by video', async () => {
    await scan(page, 'Booking · mode');
    await page.getByRole('tab', { name: 'Online' }).click();
    await page.getByRole('button', { name: 'Video call' }).click();
  });

  await test.step('Booking for: Myself, from the account', async () => {
    await expect(page.getByRole('heading', { name: 'Booking for' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Your name' })).toHaveValue('Asha Menon');
    await scan(page, 'Booking · booking for');
    await page.getByRole('button', { name: 'Continue' }).click();
  });

  await test.step('Review shows what was chosen', async () => {
    await expect(page.getByRole('heading', { name: 'Review and pay' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Individual Therapy\s*Single session\s*₹1,500$/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Mode Video call · 50 min/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Date 8 Dec, 2026 Time IST 3:00 PM - 3:50 PM/ })).toBeVisible();
    await scan(page, 'Booking · review and pay');
  });
}

test('book and pay from a profile to "Session booked"', async ({ page, baseURL, request }) => {
  const { api, checkout } = await startJourney(page, { baseURL, signedIn: true });

  await test.step('/book/<slug>: the server HTML is the same with and without the session cookie; an unknown slug is a 404', async () => {
    const html = (headers) => request.get(`/book/${THERAPIST_SLUG}`, { headers })
      .then((r) => { expect(r.status()).toBe(200); return r.text(); })
      .then((h) => h.replace(/nonce="[^"]*"/g, 'nonce=""'));
    const signedOut = await html({});
    const signedIn = await html({ cookie: `${SESSION_COOKIE}=${sessionToken(USERS.client)}` });
    expect(signedOut).toContain('data-booking-flow');
    expect(signedOut).not.toContain('Asha');
    expect(signedOut === signedIn, 'the server HTML differs for a signed-in visitor').toBe(true);
    expect((await request.get('/book/no-such-therapist')).status()).toBe(404);
  });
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
    // pay()'s useCallback dropping it). Booking for Myself sends no bookingFor.
    expect(order?.body).toMatchObject({ sessionMode: 'video', sessionPlace: 'online' });
    expect(order?.body).not.toHaveProperty('bookingFor');
  });

  await test.step('Session booked', async () => {
    await expect(page.getByText('Session booked', { exact: true })).toBeVisible();
    const success = api.requests.find((r) => r.path === '/payment/success');
    expect(success?.body).toEqual({ razorpay_order_id: ORDER_ID, razorpay_payment_id: PAYMENT_ID, razorpay_signature: TEST_SIGNATURE });
    await scanScreen(page, 'Booking · session booked');
  });

  await test.step('Booked moves on to the new session by itself, with no button to tap', async () => {
    // Story 4.2: no "View my booking" (Figma draws none); about 2 s after the check
    // lands (700 + 1400 ms, real time here) the page replaces itself.
    await expect(page.getByRole('button', { name: 'View my booking' })).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`/profile/sessions/${BOOKED_SESSION_ID}$`));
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

test('no server price: koott-b\'s message and Chat with us, no Pay to retry (12.1)', async ({ page, baseURL }) => {
  // koott-b answers an unpriced therapist or package 400 PRICE_NOT_SET before any
  // Razorpay order (story 12.1). The fixtures are all priced, so this journey says so.
  const { api, checkout } = await startJourney(page, {
    baseURL, signedIn: true,
    overrides: { 'POST /payment/create-order': (ctx) => ctx.raw(400, { success: false, message: PRICE_NOT_SET_MESSAGE, code: 'PRICE_NOT_SET' }) },
  });
  // The steps up to Review are scanned by the journeys above; only the new state is scanned here.
  await chooseUpToReview(page, { scan: async () => {} });

  await test.step('Pay: the message, and the bar offers Chat with us instead of Pay', async () => {
    await page.getByRole('button', { name: 'Pay ₹1,500' }).click();
    await expect(page.getByText(PRICE_NOT_SET_MESSAGE)).toBeVisible();
    const chat = page.getByRole('link', { name: 'Chat with us' });
    await expect(chat).toBeVisible();
    await expect(chat).toHaveAttribute('href', /^https:\/\/wa\.me\/918606040400\?text=Hi%20Koott%2C%20I%20need%20help%20booking%20a%20session%20with%20Meera%20Nair\.$/);
    await expect(page.getByRole('button', { name: /^Pay / })).toHaveCount(0);
    expect(api.requests.filter((r) => r.path === '/payment/create-order')).toHaveLength(1);
    expect(await checkout.opened()).toHaveLength(0);
    await scanScreen(page, 'Booking · no server price');
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('book for someone else, in person', async ({ page, baseURL }) => {
  // koott-b's public reads do not carry the clinic address yet (held, story 3.3): this
  // journey answers the list with it, as the therapist's own profile stores it.
  const withClinic = () => {
    const d = psychologistList();
    return {
      ...d,
      psychologists: d.psychologists.map((t) => (t.id === THERAPIST.id
        ? { ...t, office_address: '12 MG Road, Kochi, Kerala 682016', office_maps_url: null }
        : t)),
    };
  };
  const { api, checkout } = await startJourney(page, {
    baseURL, signedIn: true, overrides: { 'GET /public/psychologists': withClinic },
  });
  await chooseUpToMode(page);

  await test.step('In-person: no call rows, the clinic address and a map link', async () => {
    await page.getByRole('tab', { name: 'In-person' }).click();
    await expect(page.getByRole('button', { name: 'Video call' })).toHaveCount(0);
    await expect(page.getByText('12 MG Road, Kochi, Kerala 682016')).toBeVisible();
    const map = page.getByRole('link', { name: 'Open in Maps' });
    await expect(map).toHaveAttribute('target', '_blank');
    await expect(map).toHaveAttribute('href', /google\.com\/maps\/search\/\?api=1&query=12%20MG%20Road/);
    await scanScreen(page, 'Booking · in person');
    await page.getByRole('button', { name: 'Continue' }).click();
  });

  await test.step('Booking for someone else: their name, relationship and age', async () => {
    await expect(page.getByRole('heading', { name: 'Booking for' })).toBeVisible();
    await page.getByRole('button', { name: 'Add details' }).click();
    await page.getByRole('textbox', { name: 'Their name' }).fill('Ravi Menon');
    await page.getByRole('button', { name: /Relationship/ }).click();
    await page.getByRole('option', { name: 'Parent' }).click();
    await page.getByRole('textbox', { name: 'Their age' }).fill('64');
    await scanScreen(page, 'Booking · someone else');
    await page.getByRole('button', { name: 'Continue' }).click();
  });

  await test.step('Review shows the clinic on the Mode row', async () => {
    await expect(page.getByRole('heading', { name: 'Review and pay' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Mode In-person · 50 min 12 MG Road/ })).toBeVisible();
  });

  await test.step('Pay: the order carries bookingFor and IST times', async () => {
    await page.getByRole('button', { name: 'Pay ₹1,500' }).click();
    await expect.poll(() => checkout.opened()).toHaveLength(1);
    const order = api.requests.find((r) => r.path === '/payment/create-order');
    expect(order?.body).toMatchObject({
      psychologistId: THERAPIST.id, scheduledDate: '2026-12-08', scheduledTime: '15:00:00', amount: 1500,
      sessionPlace: 'in_person',
      bookingFor: { name: 'Ravi Menon', relationship: 'Parent', age: 64 },
    });
    await expect(page.getByText('Session booked', { exact: true })).toBeVisible();
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});
