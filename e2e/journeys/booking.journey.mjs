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
import { THERAPIST, THERAPIST_SLUG, psychologistList, psychologistPackages } from '../support/mock/fixtures/therapists.mjs';
import { PACK_COUPON, TEST_COUPON, minOrderReason } from '../support/mock/fixtures/coupons.mjs';
import {
  BOOKED_SESSION_ID, ORDER_ID, PAYMENT_ID, PRICE_NOT_SET_MESSAGE, TEST_KEY_ID, TEST_SIGNATURE,
} from '../support/mock/fixtures/payments.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

/** The plans a journey can choose: the single session, or the 6-session pack (story 4.3). */
const PLANS = {
  single: { tab: 'Single', button: /^1 session\b.*₹1,500/, row: /^Individual Therapy\s*Single session\s*₹1,500$/ },
  six: { tab: 'Packages', button: /^6 sessions\b.*₹8,100/, row: /^Individual Therapy\s*6 session pack\s*₹9,000$/ },
};

/**
 * Profile → Book a session → type, plan, today 3:00 PM (the strip), then the mode step.
 * `scan` is axe's scanScreen; a journey that walks the same screens again passes a
 * no-op, so each screen is counted once in the axe baseline.
 */
async function chooseUpToMode(page, { scan = scanScreen, plan = 'single' } = {}) {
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

  await test.step(`Choose Individual therapy, then the ${plan === 'six' ? '6-session pack' : 'single session'}`, async () => {
    await page.getByRole('button', { name: 'Individual therapy' }).click();
    await expect(page.getByRole('heading', { name: 'Select session plan' })).toBeVisible();
    await page.getByRole('tab', { name: PLANS[plan].tab }).click();
    await scan(page, 'Booking · plan');
    await page.getByRole('button', { name: PLANS[plan].button }).click();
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
async function chooseUpToReview(page, { scan = scanScreen, plan = 'single' } = {}) {
  await chooseUpToMode(page, { scan, plan });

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
    await expect(page.getByRole('button', { name: PLANS[plan].row })).toBeVisible();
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
    // Story 4.4 under reduced motion (the journeys' setting): the tick shows still, no sparkle.
    const booked = page.locator('[data-booking-state="booked"]').first();
    await expect(booked.locator('[data-booked-glyph="tick"]')).toBeVisible();
    await expect(booked.locator('[data-booked-glyph="sparkle"]')).toBeHidden();
    await scanScreen(page, 'Booking · session booked');
  });

  await test.step('Booked moves on to the new session by itself, with no button to tap', async () => {
    // Story 4.2: no "View my booking" (Figma draws none); about 2 s after the check
    // lands (700 + 1400 ms, real time here) the page replaces itself.
    await expect(page.getByRole('button', { name: 'View my booking' })).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`/profile/sessions/${BOOKED_SESSION_ID}$`));
    await expect(page.getByText('Meera Nair').first()).toBeVisible();
    await expect(page.getByText(/3:00\s*PM/i).first()).toBeVisible();
    // The carried Booked panel (4.4) fades once the session page is there, then goes.
    await expect(page.locator('[data-booked-curtain]')).toHaveCount(0);
    await scanScreen(page, 'Session details · new booking');
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

/** The Failed state (story 4.3): Figma's heading, one button, the slot card and the hold strip. */
async function expectFailed(page, { when, plan, paid, was }) {
  const failed = page.locator('[data-booking-state="failed"]');
  await expect(page.getByRole('heading', { name: 'Payment didn’t go through' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Payment didn’t go through' })).toBeFocused();
  // Exactly one action, Try again (B9): no second method, no "Change time or plan".
  await expect(failed.getByRole('button')).toHaveCount(1);
  await expect(failed.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(page.getByText(/another payment method/i)).toHaveCount(0);
  await expect(page.getByText(/change time or plan/i)).toHaveCount(0);
  // Nothing of the steps under it (never a step hidden under the Failed state).
  await expect(page.getByRole('heading', { name: 'Review and pay' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Booking for' })).toHaveCount(0);
  const card = failed.locator('[data-failed-slot]');
  await expect(card).toContainText(when);
  await expect(card).toContainText(plan);
  await expect(card).toContainText(paid);
  if (was) await expect(card.locator('s')).toHaveText(was);
  else await expect(card.locator('s')).toHaveCount(0);
  // The hold, counted to the order's slotHeldUntil (the mock holds 10 minutes).
  await expect(failed.locator('[data-hold-strip]')).toHaveText(/^No worries! We are holding your slot for\s*(09:\d\d|10:00)$/);
}

/** Review again, every choice as it was. */
async function expectReview(page, { plan, pay }) {
  await expect(page.getByRole('heading', { name: 'Review and pay' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Review and pay' })).toBeFocused();
  await expect(page.locator('[data-booking-state="failed"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: PLANS[plan].row })).toBeVisible();
  await expect(page.getByRole('button', { name: /Mode Video call · 50 min/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Date 8 Dec, 2026 Time IST 3:00 PM - 3:50 PM/ })).toBeVisible();
  await expect(page.getByRole('button', { name: pay })).toBeVisible();
}

test('a declined card, then Back to Review: a new time, the 6-session pack and a coupon kept, paid → Session booked (4.3)', async ({ page, baseURL }) => {
  const { api, checkout } = await startJourney(page, { baseURL, signedIn: true, payment: 'fail' });
  const six = psychologistPackages(THERAPIST.id).packages.find((p) => p.package_type === 'package_6');
  const orders = () => api.requests.filter((r) => r.path === '/payment/create-order');
  // The steps up to Review are scanned by the journeys above; only the Failed state is scanned here.
  await chooseUpToReview(page, { scan: async () => {}, plan: 'six' });

  await test.step(`Review: the coupon ${TEST_COUPON} (₹200 off the pack)`, async () => {
    await page.getByRole('button', { name: 'Have a coupon?' }).click();
    await page.getByRole('textbox', { name: 'Coupon code' }).fill(TEST_COUPON);
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(page.getByText(`${TEST_COUPON} applied`)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Pay ₹7,900' })).toBeVisible();
  });

  await test.step('Declined: the Failed state as drawn, one button, the slot card and the hold strip', async () => {
    await page.getByRole('button', { name: 'Pay ₹7,900' }).click();
    await expectFailed(page, { when: 'Tue 8 Dec · 3:00 PM', plan: '6 session pack', paid: '₹7,900', was: '₹9,000' });
    await expect.poll(() => api.requests.filter((r) => r.path === '/payment/failure').length).toBe(1);
    await scanScreen(page, 'Booking · payment failed · pack and coupon');
  });

  await test.step('Esc closes the Failed state onto Review, every choice kept', async () => {
    await page.keyboard.press('Escape');
    await expectReview(page, { plan: 'six', pay: 'Pay ₹7,900' });
    await expect(page.getByText(`${TEST_COUPON} applied`)).toBeVisible();
  });

  await test.step('Declined again; the header\'s Back closes it onto Review', async () => {
    await page.getByRole('button', { name: 'Pay ₹7,900' }).click();
    await expectFailed(page, { when: 'Tue 8 Dec · 3:00 PM', plan: '6 session pack', paid: '₹7,900', was: '₹9,000' });
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expectReview(page, { plan: 'six', pay: 'Pay ₹7,900' });
    expect(orders()).toHaveLength(2);
  });

  await test.step('Review\'s Date row: another free time, 4:30 PM', async () => {
    await page.getByRole('button', { name: /Date 8 Dec, 2026 Time IST 3:00 PM - 3:50 PM/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Date and time' });
    await expect(sheet).toBeVisible();
    await sheet.getByRole('group', { name: 'Free start times' }).getByRole('button', { name: '4:30 PM' }).click();
    await expect(sheet).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Date 8 Dec, 2026 Time IST 4:30 PM - 5:20 PM/ })).toBeVisible();
    await expect(page.getByText(`${TEST_COUPON} applied`)).toBeVisible();
  });

  await test.step('Pay: a new order with the new time, the pack and the coupon; Session booked', async () => {
    await checkout.setOutcome('success');
    await page.getByRole('button', { name: 'Pay ₹7,900' }).click();
    await expect(page.getByText('Session booked', { exact: true })).toBeVisible();
    expect(orders()).toHaveLength(3);
    expect(orders()[0].body).toMatchObject({ scheduledDate: '2026-12-08', scheduledTime: '15:00:00' });
    expect(orders()[2].body).toMatchObject({
      psychologistId: THERAPIST.id, scheduledDate: '2026-12-08', scheduledTime: '16:30:00',
      amount: 8100, packageId: six.id, sessionType: 'Package Session', couponCode: TEST_COUPON,
      sessionMode: 'video', sessionPlace: 'online',
    });
    const opened = await checkout.opened();
    expect(opened).toHaveLength(3);
    expect(opened[2]).toMatchObject({ amount: 790000 });
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

/** Review's plan row → the plan sheet → a plan; the sheet closes onto Review. */
async function changePlan(page, from, to) {
  await page.getByRole('button', { name: PLANS[from].row }).click();
  const sheet = page.getByRole('dialog', { name: 'Session plan' });
  await expect(sheet).toBeVisible();
  await sheet.getByRole('tab', { name: PLANS[to].tab }).click();
  await sheet.getByRole('button', { name: PLANS[to].button }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole('button', { name: PLANS[to].row })).toBeVisible();
}
async function applyCoupon(page, code) {
  await page.getByRole('button', { name: 'Have a coupon?' }).click();
  await page.getByRole('textbox', { name: 'Coupon code' }).fill(code);
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText(`${code} applied`)).toBeVisible();
}
/** Review's Total, in rupees. */
async function reviewTotal(page) {
  const label = await page.getByRole('button', { name: /^Pay ₹/ }).textContent();
  return Number(label.replace(/[^0-9.]/g, ''));
}

test('a coupon kept across plan changes: Review\'s total is what create-order charges (H89)', async ({ page, baseURL }) => {
  const { api, checkout } = await startJourney(page, { baseURL, signedIn: true });
  const six = psychologistPackages(THERAPIST.id).packages.find((p) => p.package_type === 'package_6');
  const checks = () => api.requests.filter((r) => r.path === '/coupons/validate');
  // The steps up to Review are scanned by the journeys above.
  await chooseUpToReview(page, { scan: async () => {} });

  await test.step(`${TEST_COUPON} on the single session: Pay ₹1,300`, async () => {
    await applyCoupon(page, TEST_COUPON);
    await expect(page.getByRole('button', { name: 'Pay ₹1,300' })).toBeVisible();
  });

  await test.step('Plan → the 6-session pack: the code is checked again at ₹8,100; Pay ₹7,900, not the single\'s ₹1,300', async () => {
    await changePlan(page, 'single', 'six');
    await expect(page.getByRole('button', { name: 'Pay ₹7,900' })).toBeVisible();
    await expect(page.getByText(`${TEST_COUPON} applied`)).toBeVisible();
    expect(checks().at(-1)?.body).toEqual({ code: TEST_COUPON, amount: 8100 });
  });

  await test.step(`${PACK_COUPON} (10%, at most ₹500, ₹3,000 or more) on the pack: Pay ₹7,600`, async () => {
    await page.getByRole('button', { name: 'Remove' }).click();
    await applyCoupon(page, PACK_COUPON);
    await expect(page.getByRole('button', { name: 'Pay ₹7,600' })).toBeVisible();
  });

  await test.step('Plan → single: the code no longer holds; dropped with koott-b\'s reason, Pay ₹1,500', async () => {
    await changePlan(page, 'six', 'single');
    await expect(page.getByText(minOrderReason(3000))).toBeVisible();
    await expect(page.getByRole('button', { name: 'Have a coupon?' })).toBeVisible();
    await expect(page.getByText(`${PACK_COUPON} applied`)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Pay ₹1,500' })).toBeVisible();
    await scanScreen(page, 'Booking · review · coupon dropped on a plan change');
  });

  await test.step('Back to the pack with the code again; Pay: the order and checkout carry exactly Review\'s total', async () => {
    await changePlan(page, 'single', 'six');
    await expect(page.getByText(minOrderReason(3000))).toBeVisible(); // until another code is tried
    await applyCoupon(page, PACK_COUPON);
    await expect(page.getByText(minOrderReason(3000))).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Pay ₹7,600' })).toBeVisible();
    const total = await reviewTotal(page);
    await page.getByRole('button', { name: 'Pay ₹7,600' }).click();
    await expect(page.getByText('Session booked', { exact: true })).toBeVisible();
    const orders = api.requests.filter((r) => r.path === '/payment/create-order');
    expect(orders).toHaveLength(1);
    expect(orders[0].body).toMatchObject({ amount: 8100, packageId: six.id, couponCode: PACK_COUPON });
    const [opened] = await checkout.opened();
    expect(opened.amount, 'Razorpay opened on Review\'s total').toBe(Math.round(total * 100));
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('a failed payment offers Try again, then books', async ({ page, baseURL }) => {
  const { api, checkout } = await startJourney(page, { baseURL, signedIn: true, payment: 'fail' });
  await chooseUpToReview(page);

  await test.step('The card is declined: Payment didn\'t go through', async () => {
    await page.getByRole('button', { name: 'Pay ₹1,500' }).click();
    await expectFailed(page, { when: 'Tue 8 Dec · 3:00 PM', plan: 'Single session', paid: '₹1,500', was: null });
    await expect.poll(() => api.requests.filter((r) => r.path === '/payment/failure').length).toBe(1);
    expect(api.requests.find((r) => r.path === '/payment/failure')?.body).toMatchObject({ razorpay_order_id: ORDER_ID });
    await scanScreen(page, 'Booking · payment failed');
  });

  await test.step('Try again: a new order opens checkout, and the session is booked', async () => {
    await checkout.setOutcome('success');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByText('Session booked', { exact: true })).toBeVisible();
    expect(await checkout.opened()).toHaveLength(2);
    const orders = api.requests.filter((r) => r.path === '/payment/create-order');
    expect(orders).toHaveLength(2);
    expect(orders[1].body).toMatchObject({ scheduledDate: '2026-12-08', scheduledTime: '15:00:00', amount: 1500 });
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
