// Journey 2: book and pay from a therapist profile to the ticket "Session booked"
// (EXPERIENCE.md › Key flows, Flow 1, and its "Payment fails" path), on the 31 Dec
// booking: kind → time → plan → Review and pay. A second journey books in person.
//
// The client is already signed in (journey 1 covers signing in). Razorpay's
// checkout is the test-mode stub: it hands back test ids for the order, and the
// mock's /payment/success creates the session, which then shows up in her
// sessions. "Booked" becomes the ticket, which stays; "View session" opens the new
// session's page. Times are Asia/Kolkata (the journeys' timezoneId); the order always
// carries IST values.

import { expect, test } from '@playwright/test';
import { SESSION_COOKIE, sessionToken } from '../support/mock/session.mjs';
import { CLIENT_PACKAGE_ID } from '../support/mock/fixtures/client.mjs';
import { USERS } from '../support/mockBackend.mjs';
import { THERAPIST, THERAPIST_SLUG, psychologistList, psychologistPackages } from '../support/mock/fixtures/therapists.mjs';
import { PACK_COUPON, TEST_COUPON, minOrderReason } from '../support/mock/fixtures/coupons.mjs';
import {
  BOOKED_SESSION_ID, ORDER_ID, PAYMENT_ID, PRICE_NOT_SET_MESSAGE, TEST_KEY_ID, TEST_SIGNATURE,
} from '../support/mock/fixtures/payments.mjs';
import { scanScreen } from './support/axe.mjs';
import { PLANS, expectReview, expectTicket, freeTimes, pickKind, pickPlan, pickTime, reviewPart } from './support/book.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

/** react-aria's announcer keeps an unnamed node for 7 s after a button was busy; axe reads it as an image. */
const quiet = (page) => expect(page.locator('[data-live-announcer] [role="img"]')).toHaveCount(0, { timeout: 12_000 });

const holds = (api) => api.requests.filter((r) => r.path === '/payment/hold-slot');

/**
 * Profile → Book now → individual → today 3:00 PM → the plan → Review and pay.
 * `scan` is axe's scanScreen; a journey that walks the same screens again passes a
 * no-op, so each screen is counted once in the axe baseline.
 */
async function chooseUpToReview(page, { scan = scanScreen, plan = 'single' } = {}) {
  await test.step('Therapist profile loads', async () => {
    await page.goto(`/service-page/${THERAPIST_SLUG}`);
    await expect(page.getByRole('heading', { name: 'Meera Nair' }).first()).toBeVisible();
    await scan(page, 'Therapist profile');
  });

  await test.step('Book now opens booking on its first question', async () => {
    await page.getByRole('button', { name: 'Book now' }).click();
    await expect(page).toHaveURL((u) => u.pathname === `/book/${THERAPIST_SLUG}` && u.search === '');
    await expect(page.getByRole('heading', { name: 'What kind of session?' })).toBeVisible();
    await scan(page, 'Booking · kind');
    await pickKind(page);
  });

  await test.step('Pick a time: today, 3:00 PM; the tap moves on', async () => {
    await expect(page.getByRole('heading', { name: 'Pick a time' })).toBeVisible();
    await expect(page.locator('[data-day="2026-12-08"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-day="2026-12-08"]')).toHaveAccessibleName(/^Today\b/);
    await expect(freeTimes(page).getByRole('button', { name: '3:00 PM' })).toBeVisible();
    await scan(page, 'Booking · slot');
    await freeTimes(page).getByRole('button', { name: '3:00 PM' }).click();
  });

  await test.step(`Then the ${plan === 'six' ? '6-session pack' : 'single session'}; the tap opens Review`, async () => {
    await expect(page.getByRole('heading', { name: 'Choose a plan' })).toBeVisible();
    await scan(page, 'Booking · plan');
    await pickPlan(page, plan);
  });

  await test.step('Review shows what was chosen, online by default, and holds the time', async () => {
    await expectReview(page, { plan });
    await expect(page.getByRole('button', { name: 'Meet on: Google Meet, Link on WhatsApp. Change' })).toBeVisible();
    await expect(page.locator('[data-held]')).toHaveText(/^Held (14:\d\d|15:00)$/);
    await scan(page, 'Booking · review and pay');
  });
}

test('book and pay from a profile to the ticket "Session booked"', async ({ page, baseURL, request }) => {
  const { api, checkout } = await startJourney(page, { baseURL, signedIn: true, pack: false });

  await test.step('/book/<slug>: the server HTML is the same with and without the session cookie; an unknown slug is a 404', async () => {
    const html = (headers) => request.get(`/book/${THERAPIST_SLUG}`, { headers })
      .then((r) => { expect(r.status()).toBe(200); return r.text(); })
      .then((h) => h.replace(/nonce="[^"]*"/g, 'nonce=""'));
    // Next may build the page again between the two requests, and then numbers its data anew: ask for
    // a new pair. A page that depends on the cookie differs in every pair.
    await expect(async () => {
      const signedOut = await html({});
      const signedIn = await html({ cookie: `${SESSION_COOKIE}=${sessionToken(USERS.client)}` });
      expect(signedOut).toContain('data-booking-flow');
      expect(signedOut).not.toContain('Asha');
      expect(signedOut === signedIn, 'the server HTML differs for a signed-in visitor').toBe(true);
    }).toPass({ timeout: 10_000 });
    expect((await request.get('/book/no-such-therapist')).status()).toBe(404);
  });
  await chooseUpToReview(page);

  await test.step('Opening Review asked koott-b once to hold the time, in IST', async () => {
    expect(holds(api)).toHaveLength(1);
    expect(holds(api)[0].body).toMatchObject({ psychologistId: THERAPIST.id, scheduledDate: '2026-12-08', scheduledTime: '15:00' });
    expect(api.requests.filter((r) => r.path === '/payment/create-order')).toHaveLength(0);
  });

  await test.step('Pay: an order, then Razorpay checkout (test mode)', async () => {
    await page.getByRole('button', { name: 'Agree & pay ₹1,500' }).click();
    await expect.poll(() => checkout.opened()).toHaveLength(1);
    const [opened] = await checkout.opened();
    expect(opened).toMatchObject({ key: TEST_KEY_ID, order_id: ORDER_ID, amount: 150000, currency: 'INR' });
    const order = api.requests.find((r) => r.path === '/payment/create-order');
    expect(order?.body).toMatchObject({
      psychologistId: THERAPIST.id, scheduledDate: '2026-12-08', scheduledTime: '15:00:00', amount: 1500,
    });
    // Nobody was asked how to meet: a video call is what Review shows, and the order must
    // carry it (13.1). Booking for someone else is gone, so there is never a bookingFor.
    expect(order?.body).toMatchObject({ sessionMode: 'video', sessionPlace: 'online' });
    expect(order?.body).not.toHaveProperty('bookingFor');
  });

  await test.step('Booked, then the ticket, which stays', async () => {
    await expect(page.getByText('Booked', { exact: true })).toBeVisible();
    const success = api.requests.find((r) => r.path === '/payment/success');
    expect(success?.body).toEqual({ razorpay_order_id: ORDER_ID, razorpay_payment_id: PAYMENT_ID, razorpay_signature: TEST_SIGNATURE });
    // Story 4.4 under reduced motion (the journeys' setting): the tick shows still.
    const booked = page.locator('[data-booking-state="booked"]').first();
    await expect(booked.locator('[data-booked-glyph="tick"]')).toBeVisible();
    await expectTicket(page);
    const ticket = page.locator('[data-ticket]');
    await expect(ticket).toContainText('Meera Nair');
    await expect(ticket).toContainText('Tue, 8 Dec');
    await expect(ticket).toContainText('3:00 PM IST');
    await expect(ticket).toContainText('₹1,500');
    await quiet(page);
    await scanScreen(page, 'Booking · session booked');
    // It no longer moves on by itself (31 Dec): five of the page's seconds later it is still here.
    await page.clock.runFor(5000);
    await expect(ticket).toBeVisible();
    await expect(page).toHaveURL((u) => u.pathname === `/book/${THERAPIST_SLUG}`);
  });

  await test.step('View session opens the new session', async () => {
    await page.getByRole('button', { name: 'View session' }).click();
    await expect(page).toHaveURL(new RegExp(`/profile/sessions/${BOOKED_SESSION_ID}$`));
    await expect(page.getByRole('heading', { name: 'Session with Meera' })).toBeVisible();
    await expect(page.getByText(/3:00\s*PM/i).first()).toBeVisible();
    await scanScreen(page, 'Session details · new booking');
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

/** The Failed state (story 4.3, 31 Dec): its heading, Try again, the slot card and how long the time is held. */
async function expectFailed(page, { when, plan, paid }) {
  const failed = page.locator('[data-booking-state="failed"]');
  await expect(page.getByRole('heading', { name: 'Let’s try that once more' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Let’s try that once more' })).toBeFocused();
  // Exactly one action, Try again (B9), and the care team beside it: no second method, no "Change time or plan".
  await expect(failed.getByRole('button')).toHaveCount(1);
  await expect(failed.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(failed.getByRole('link')).toHaveCount(1);
  await expect(failed.getByRole('link', { name: 'Chat with our care team' })).toHaveAttribute('href', /^https:\/\/wa\.me\//);
  await expect(page.getByText(/another payment method/i)).toHaveCount(0);
  await expect(page.getByText(/change time or plan/i)).toHaveCount(0);
  // Nothing of the steps under it (never a step hidden under the Failed state).
  await expect(page.getByRole('heading', { name: 'Review and pay' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Choose a plan' })).toHaveCount(0);
  const card = failed.locator('[data-failed-slot]');
  await expect(card).toContainText(when);
  await expect(card).toContainText(plan);
  await expect(card).toContainText(paid);
  // The hold, counted to the order's slotHeldUntil (the mock holds 10 minutes).
  await expect(failed).toContainText(/your time is still yours for (0?9:\d\d|10:00) more\. Any money taken comes back in 5 to 7 working days\./);
}

/** Review again, every choice as it was. */
async function expectReviewKept(page, { plan, pay, when }) {
  await expectReview(page, { plan, pay, when });
  await expect(page.getByRole('heading', { name: 'Review and pay' })).toBeFocused();
  await expect(page.locator('[data-booking-state="failed"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Meet on: Google Meet, Link on WhatsApp. Change' })).toBeVisible();
}

/** The code on Review's bill. */
const applied = (page) => page.locator('[data-coupon="applied"]');
/** Add a coupon → the code → Apply; the sheet closes onto the bill with the code in it. */
async function applyCoupon(page, code) {
  await page.getByRole('button', { name: 'Add a coupon' }).click();
  const sheet = page.getByRole('dialog', { name: 'Add a coupon' });
  await sheet.getByRole('textbox', { name: 'Coupon code' }).fill(code);
  await sheet.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(sheet).toHaveCount(0);
  await expect(applied(page)).toContainText(code);
}

test('a declined card, then Back to Review: a new time, the 6-session pack and a coupon kept, paid → booked (4.3)', async ({ page, baseURL }) => {
  const { api, checkout } = await startJourney(page, { baseURL, signedIn: true, pack: false, payment: 'fail' });
  const six = psychologistPackages(THERAPIST.id).packages.find((p) => p.package_type === 'package_6');
  const orders = () => api.requests.filter((r) => r.path === '/payment/create-order');
  // The steps up to Review are scanned by the journeys above; only the Failed state is scanned here.
  await chooseUpToReview(page, { scan: async () => {}, plan: 'six' });

  await test.step(`Review: the coupon ${TEST_COUPON} (₹200 off the pack)`, async () => {
    await applyCoupon(page, TEST_COUPON);
    await expect(page.getByRole('button', { name: 'Agree & pay ₹7,900' })).toBeVisible();
  });

  await test.step('Declined: the Failed state as drawn, one button, the slot card and the time held', async () => {
    await page.getByRole('button', { name: 'Agree & pay ₹7,900' }).click();
    await expectFailed(page, { when: 'Today, 3:00 PM', plan: 'Meera Nair · 6 sessions', paid: '₹7,900' });
    await expect.poll(() => api.requests.filter((r) => r.path === '/payment/failure').length).toBe(1);
    await quiet(page);
    await scanScreen(page, 'Booking · payment failed · pack and coupon');
  });

  await test.step('Esc closes the Failed state onto Review, every choice kept', async () => {
    await page.keyboard.press('Escape');
    await expectReviewKept(page, { plan: 'six', pay: 'Agree & pay ₹7,900' });
    await expect(applied(page)).toContainText(TEST_COUPON);
  });

  await test.step('Declined again; the header\'s Back closes it onto Review', async () => {
    await page.getByRole('button', { name: 'Agree & pay ₹7,900' }).click();
    await expectFailed(page, { when: 'Today, 3:00 PM', plan: 'Meera Nair · 6 sessions', paid: '₹7,900' });
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expectReviewKept(page, { plan: 'six', pay: 'Agree & pay ₹7,900' });
    expect(orders()).toHaveLength(2);
  });

  await test.step('Review\'s When: another free time, 4:30 PM', async () => {
    await reviewPart(page, 'When').click();
    const sheet = page.getByRole('dialog', { name: 'Date and time' });
    await expect(sheet).toBeVisible();
    await freeTimes(sheet).getByRole('button', { name: '4:30 PM' }).click();
    await expect(sheet).toHaveCount(0);
    await expectReview(page, { plan: 'six', when: 'Today, 4:30 PM', pay: 'Agree & pay ₹7,900' });
    // The new time is held in its turn.
    await expect.poll(() => holds(api).at(-1)?.body?.scheduledTime).toBe('16:30');
    await expect(applied(page)).toContainText(TEST_COUPON);
  });

  await test.step('Pay: a new order with the new time, the pack and the coupon; booked', async () => {
    await checkout.setOutcome('success');
    await page.getByRole('button', { name: 'Agree & pay ₹7,900' }).click();
    await expectTicket(page);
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

/** Review's Plan → the plan sheet → a plan; the sheet closes onto Review. */
async function changePlan(page, from, to) {
  await page.getByRole('button', { name: PLANS[from].part }).click();
  const sheet = page.getByRole('dialog', { name: 'Session plan' });
  await expect(sheet).toBeVisible();
  await sheet.getByRole('button', { name: PLANS[to].button }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole('button', { name: PLANS[to].part })).toBeVisible();
}
/** Review's Total, in rupees. */
async function reviewTotal(page) {
  const label = await page.getByRole('button', { name: /^Agree & pay ₹/ }).textContent();
  return Number(label.replace(/[^0-9.]/g, ''));
}

test('a coupon kept across plan changes: Review\'s total is what create-order charges (H89)', async ({ page, baseURL }) => {
  const { api, checkout } = await startJourney(page, { baseURL, signedIn: true, pack: false });
  const six = psychologistPackages(THERAPIST.id).packages.find((p) => p.package_type === 'package_6');
  const checks = () => api.requests.filter((r) => r.path === '/coupons/validate');
  // The steps up to Review are scanned by the journeys above.
  await chooseUpToReview(page, { scan: async () => {} });

  await test.step(`${TEST_COUPON} on the single session: Pay ₹1,300`, async () => {
    await applyCoupon(page, TEST_COUPON);
    await expect(page.getByRole('button', { name: 'Agree & pay ₹1,300' })).toBeVisible();
  });

  await test.step('Plan → the 6-session pack: the code is checked again at ₹8,100; Pay ₹7,900, not the single\'s ₹1,300', async () => {
    await changePlan(page, 'single', 'six');
    await expect(page.getByRole('button', { name: 'Agree & pay ₹7,900' })).toBeVisible();
    await expect(applied(page)).toContainText(TEST_COUPON);
    expect(checks().at(-1)?.body).toEqual({ code: TEST_COUPON, amount: 8100 });
  });

  await test.step(`${PACK_COUPON} (10%, at most ₹500, ₹3,000 or more) on the pack: Pay ₹7,600`, async () => {
    await page.getByRole('button', { name: `Remove ${TEST_COUPON}` }).click();
    await applyCoupon(page, PACK_COUPON);
    await expect(page.getByRole('button', { name: 'Agree & pay ₹7,600' })).toBeVisible();
  });

  await test.step('Plan → single: the code no longer holds; dropped with koott-b\'s reason, Pay ₹1,500', async () => {
    await changePlan(page, 'six', 'single');
    await expect(page.getByText(minOrderReason(3000))).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add a coupon' })).toBeVisible();
    await expect(applied(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Agree & pay ₹1,500' })).toBeVisible();
    await scanScreen(page, 'Booking · review · coupon dropped on a plan change');
  });

  await test.step('Back to the pack with the code again; Pay: the order and checkout carry exactly Review\'s total', async () => {
    await changePlan(page, 'single', 'six');
    await expect(page.getByText(minOrderReason(3000))).toBeVisible(); // until another code is tried
    await applyCoupon(page, PACK_COUPON);
    await expect(page.getByText(minOrderReason(3000))).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Agree & pay ₹7,600' })).toBeVisible();
    const total = await reviewTotal(page);
    await page.getByRole('button', { name: 'Agree & pay ₹7,600' }).click();
    await expectTicket(page);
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
  const { api, checkout } = await startJourney(page, { baseURL, signedIn: true, pack: false, payment: 'fail' });
  await chooseUpToReview(page);

  await test.step('The card is declined: once more, and nothing to choose again', async () => {
    await page.getByRole('button', { name: 'Agree & pay ₹1,500' }).click();
    await expectFailed(page, { when: 'Today, 3:00 PM', plan: 'Meera Nair · Single session', paid: '₹1,500' });
    await expect.poll(() => api.requests.filter((r) => r.path === '/payment/failure').length).toBe(1);
    expect(api.requests.find((r) => r.path === '/payment/failure')?.body).toMatchObject({ razorpay_order_id: ORDER_ID });
    await quiet(page);
    await scanScreen(page, 'Booking · payment failed');
  });

  await test.step('Try again: a new order opens checkout, and the session is booked', async () => {
    await checkout.setOutcome('success');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expectTicket(page);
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
    baseURL, signedIn: true, pack: false,
    overrides: { 'POST /payment/create-order': (ctx) => ctx.raw(400, { success: false, message: PRICE_NOT_SET_MESSAGE, code: 'PRICE_NOT_SET' }) },
  });
  // The steps up to Review are scanned by the journeys above; only the new state is scanned here.
  await chooseUpToReview(page, { scan: async () => {} });

  await test.step('Pay: the message, and the bar offers Chat with us instead of Pay', async () => {
    await page.getByRole('button', { name: 'Agree & pay ₹1,500' }).click();
    await expect(page.getByText(PRICE_NOT_SET_MESSAGE)).toBeVisible();
    const chat = page.getByRole('link', { name: 'Chat with us' });
    await expect(chat).toBeVisible();
    await expect(chat).toHaveAttribute('href', /^https:\/\/wa\.me\/918606040400\?text=Hi%20Koott%2C%20I%20need%20help%20booking%20a%20session%20with%20Meera%20Nair\.$/);
    await expect(page.getByRole('button', { name: /^Agree & pay / })).toHaveCount(0);
    expect(api.requests.filter((r) => r.path === '/payment/create-order')).toHaveLength(1);
    expect(await checkout.opened()).toHaveLength(0);
    // This refusal is quick and react-aria adds the node 100 ms late: see it come before it goes.
    await expect(page.locator('[data-live-announcer] [role="img"]')).toHaveCount(1);
    await quiet(page);
    await scanScreen(page, 'Booking · no server price');
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('a client with a pack: Book session 4 on the profile, a time, Confirm booking, nothing to pay', async ({ page, baseURL }) => {
  const { api, checkout } = await startJourney(page, { baseURL, signedIn: true });

  await test.step('the profile says what is left and books the next one from the pack', async () => {
    await page.goto(`/service-page/${THERAPIST_SLUG}`);
    await expect(page.locator('[data-own-pack]')).toContainText('3 sessions left with Meera');
    await expect(page.getByRole('button', { name: 'Book now' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Book session 4' }).click();
    await expect(page).toHaveURL((u) => u.pathname === `/book/${THERAPIST_SLUG}` && u.searchParams.get('package') === CLIENT_PACKAGE_ID);
  });

  await test.step('a time, then Review and book: only the time can change, and nothing is owed', async () => {
    await pickTime(page);
    await expect(page.getByRole('heading', { name: 'Review and book' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'When: Today, 3:00 PM, IST, 50 minutes. Change' })).toBeVisible();
    for (const label of ['Session', 'Meet on', 'Plan']) await expect(reviewPart(page, label)).toHaveCount(0);
    await expect(page.getByText('Session 4 of 6')).toBeVisible();
    await expect(page.locator('[data-bill]')).toContainText(/To pay\s*₹0/);
    await expect(page.getByRole('button', { name: 'Add a coupon' })).toHaveCount(0);
    await scanScreen(page, 'Booking · review and book, from a pack');
  });

  await test.step('Confirm booking: booked from the pack in IST, with no order', async () => {
    await page.getByRole('button', { name: 'Confirm booking', exact: true }).click();
    await expectTicket(page);
    await expect(page.locator('[data-ticket]')).toContainText('From your pack');
    const booked = api.requests.filter((r) => r.path === '/clients/book-remaining-session');
    expect(booked).toHaveLength(1);
    expect(booked[0].body).toMatchObject({ package_id: CLIENT_PACKAGE_ID, scheduled_date: '2026-12-08' });
    expect(booked[0].body.scheduled_time).toMatch(/^15:00/);
    expect(api.requests.filter((r) => r.path === '/payment/create-order')).toEqual([]);
    expect(await checkout.opened()).toHaveLength(0);
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('book in person: the clinic, and an order that says so', async ({ page, baseURL }) => {
  // The address is the therapist's own (koott-b's public list, once she meets in person).
  const inClinic = () => {
    const d = psychologistList();
    return {
      ...d,
      psychologists: d.psychologists.map((t) => (t.id === THERAPIST.id
        ? { ...t, session_modes: ['online', 'in_person'], office_address: '12 MG Road, Kochi, Kerala 682016', office_maps_url: null }
        : t)),
    };
  };
  const { api, checkout } = await startJourney(page, {
    baseURL, signedIn: true, pack: false, overrides: { 'GET /public/psychologists': inClinic },
  });

  await test.step('Pick a time: Online or In person, and the clinic\'s city', async () => {
    await page.goto(`/book/${THERAPIST_SLUG}`);
    await pickKind(page);
    const where = page.getByRole('tablist', { name: 'Where to meet' });
    await expect(where.getByRole('tab', { name: 'Online' })).toHaveAttribute('aria-selected', 'true');
    await where.getByRole('tab', { name: 'In person' }).click();
    await expect(page.getByText('Koott, Kochi')).toBeVisible();
    await expect(page.getByText('We send the address after you book')).toBeVisible();
    await scanScreen(page, 'Booking · in person');
    await freeTimes(page).getByRole('button', { name: '3:00 PM' }).click();
    await pickPlan(page);
  });

  await test.step('Review says where, and offers no call', async () => {
    await expectReview(page, { pay: 'Agree & pay ₹1,500' });
    await expect(page.getByRole('button', { name: 'Where: Koott, Kochi, Address on WhatsApp. Change' })).toBeVisible();
    await expect(reviewPart(page, 'Meet on')).toHaveCount(0);
  });

  await test.step('Pay: the order carries the place and IST times', async () => {
    await page.getByRole('button', { name: 'Agree & pay ₹1,500' }).click();
    await expect.poll(() => checkout.opened()).toHaveLength(1);
    const order = api.requests.find((r) => r.path === '/payment/create-order');
    expect(order?.body).toMatchObject({
      psychologistId: THERAPIST.id, scheduledDate: '2026-12-08', scheduledTime: '15:00:00', amount: 1500,
      sessionPlace: 'in_person',
    });
    await expectTicket(page);
    await expect(page.locator('[data-ticket]')).toContainText('Koott, Kochi');
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});
