// One booking flow, end to end (story 4.2, requirements 1, 2, 5, 7, 8, 10; UJ-1),
// on the production build with the mock backend and Razorpay's test-mode stub.
//
// UJ-1, signed out, with analytics consent: Home → "View all therapists" → the
// listing → a card → the profile → Book a session → the WhatsApp number and its
// code → type, plan, slot, mode, Booking for → Review → Pay → "Session booked" →
// the session's page, untapped. The mock's POST /analytics/events bodies hold the
// funnel once each, counsellor_list_view first and payment_opened last, and
// booking_step_viewed once per step shown. A second tab, now signed in, opens Book
// with no login sheet.
//
// The same flow from the listing's card and from Home's card straight to Book;
// /therapist-profile is one 308; /payment/success draws Booking's states (a
// confirmed order moves on, an unknown one never shows a success); /payment/failure
// offers one "Try again", to the therapist's booking when the order names one.

import { expect, test } from '@playwright/test';
import { FIXED_NOW_MS } from '../support/mock/clock.mjs';
import { LOGIN_CODE, LOGIN_PHONE } from '../support/mock/fixtures/auth.mjs';
import { SESSION_ID } from '../support/mock/fixtures/client.mjs';
import { BOOKED_SESSION_ID, ORDER_ID } from '../support/mock/fixtures/payments.mjs';
import { THERAPIST, THERAPIST_SLUG } from '../support/mock/fixtures/therapists.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const LISTING = '/book-malayali-psychologists';
const PROFILE = `/service-page/${THERAPIST_SLUG}`;
const BOOK = `/book/${THERAPIST_SLUG}`;
const FUNNEL = [
  'counsellor_list_view', 'counsellor_profile_view', 'booking_started', 'phone_verified',
  'plan_selected', 'slot_selected', 'checkout_started', 'payment_opened',
];

/** A visitor who said yes to analytics (the journeys' default is no). */
const consentToAnalytics = (target) => target.addInitScript((at) => {
  try {
    localStorage.setItem('koott_consent', JSON.stringify({ analytics: true, advertising: false, version: 'v2', at }));
  } catch (_) { /* storage blocked */ }
}, FIXED_NOW_MS);

/** Every event the browser sent to POST /analytics/events, in order. */
const sentEvents = (api) => api.requests
  .filter((r) => r.method === 'POST' && r.path === '/analytics/events')
  .flatMap((r) => r.body?.events || []);

const card = (page, slug) => page.locator('[data-therapist-card]').filter({ has: page.locator(`a[href="/book/${slug}"]`) }).first();

/** At the WhatsApp number sheet Book opens for a signed-out visitor: the number, then the code. */
async function signInAtBook(page) {
  const sheet = page.getByRole('dialog', { name: /WhatsApp number/ });
  await expect(sheet).toBeVisible();
  await scanScreen(page, 'Booking · number check', { include: '[role="dialog"]' });
  await sheet.getByRole('textbox', { name: /WhatsApp number/ }).fill(LOGIN_PHONE);
  await sheet.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('textbox', { name: 'Digit 1 of 6' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Digit 1 of 6' }).pressSequentially(LOGIN_CODE);
  await expect(sheet).toBeHidden();
}

/**
 * From booking's first step to Pay, Session booked and the session's page. A card's
 * Book now opens the type step; the profile's Book opens the date step for the
 * therapist's type (D3.3, `fromDate`), and the plan is asked after the time.
 */
async function bookAndPay(page, { api, checkout }, { fromDate = false } = {}) {
  const pickTime = async () => {
    await expect(page.getByRole('heading', { name: 'Select slot' })).toBeVisible();
    await page.getByRole('group', { name: 'Free start times' }).getByRole('button', { name: '3:00 PM' }).click();
  };
  const pickPlan = async () => {
    await expect(page.getByRole('heading', { name: 'Select session plan' })).toBeVisible();
    await page.getByRole('tab', { name: 'Single' }).click();
    await page.getByRole('button', { name: /^1 session\b.*₹1,500/ }).click();
  };
  await test.step(fromDate ? 'slot, plan' : 'type, plan, slot', async () => {
    if (fromDate) {
      await pickTime();
      await pickPlan();
      return;
    }
    await expect(page.getByRole('heading', { name: 'What kind of session are you looking for?' })).toBeVisible();
    await page.getByRole('button', { name: 'Individual therapy' }).click();
    await pickPlan();
    await pickTime();
  });

  await test.step('mode, Booking for, Review', async () => {
    await expect(page.getByRole('heading', { name: 'How would you like to talk?' })).toBeVisible();
    await page.getByRole('tab', { name: 'Online' }).click();
    await page.getByRole('button', { name: 'Video call' }).click();
    await expect(page.getByRole('heading', { name: 'Booking for' })).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('heading', { name: 'Review and pay' })).toBeVisible();
  });

  await test.step('Pay, Session booked, then the session page by itself', async () => {
    await page.getByRole('button', { name: 'Pay ₹1,500' }).click();
    await expect.poll(() => checkout.opened()).toHaveLength(1);
    const order = api.requests.find((r) => r.path === '/payment/create-order');
    expect(order?.body).toMatchObject({ psychologistId: THERAPIST.id, scheduledDate: '2026-12-08', scheduledTime: '15:00:00', amount: 1500 });
    await expect(page.getByText('Session booked', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'View my booking' })).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`/profile/sessions/${BOOKED_SESSION_ID}$`));
    await expect(page.getByText('Meera Nair').first()).toBeVisible();
  });
}

test('UJ-1: Home → listing → profile → Book signed out → Session booked, the funnel once each', async ({ context, baseURL }) => {
  const { api, checkout } = await startJourney(context, { baseURL });
  await consentToAnalytics(context);
  const page = await context.newPage();

  await test.step('Home → "View all therapists" → the listing', async () => {
    await page.goto('/');
    // Home has drawn its cards (hydrated) before the link is tapped, as listing.journey waits.
    await expect(page.locator('[data-therapist-card]')).toHaveCount(6);
    // Scroll first and let Home's bar and pinned search finish sliding (D2.3's
    // booking view), or a tap during the move is lost (seen on Linux).
    const viewAll = page.getByRole('link', { name: 'View all therapists' });
    await viewAll.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.getAnimations()
      .every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity));
    await viewAll.click();
    await expect(page).toHaveURL((u) => u.pathname === LISTING);
    await expect(card(page, THERAPIST_SLUG)).toBeVisible();
  });

  await test.step('a card → the profile → Book a session, signed out', async () => {
    await card(page, THERAPIST_SLUG).locator(`a[href="${PROFILE}"]`).first().click();
    await expect(page).toHaveURL((u) => u.pathname === PROFILE);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Meera Nair');
    // Signed out, Book opens the number check in place (Q6); the flow follows the code.
    await page.getByRole('button', { name: 'Book a session' }).first().click();
    await signInAtBook(page);
    await expect(page).toHaveURL((u) => u.pathname === BOOK);
    // The fixture number has an account: booking greets it, then goes on.
    const welcome = page.getByRole('dialog', { name: 'We found your account' });
    await expect(welcome).toBeVisible();
    await welcome.getByRole('button', { name: 'Continue booking' }).click();
    await expect(welcome).toBeHidden();
  });

  await bookAndPay(page, { api, checkout }, { fromDate: true });

  await test.step('the funnel, once each, list view first and payment opened last', async () => {
    await expect.poll(() => sentEvents(api).filter((e) => e.name === 'payment_opened').length, { timeout: 20_000 }).toBe(1);
    const events = sentEvents(api);
    const funnel = events.filter((e) => FUNNEL.includes(e.name)).map((e) => e.name);
    for (const name of FUNNEL) expect(funnel.filter((n) => n === name), name).toHaveLength(1);
    expect(funnel[0]).toBe('counsellor_list_view');
    expect(funnel.at(-1)).toBe('payment_opened');
    for (const e of events.filter((x) => FUNNEL.includes(x.name) && x.name !== 'counsellor_list_view')) {
      expect(e.psychologistId, e.name).toBe(THERAPIST.id);
    }
    const steps = events.filter((e) => e.name === 'booking_step_viewed').map((e) => e.props?.step);
    expect(steps.length).toBeGreaterThan(0);
    expect(new Set(steps).size, `booking_step_viewed once per step: ${steps.join(', ')}`).toBe(steps.length);
  });

  await test.step('a second tab, signed in, opens Book with no login sheet', async () => {
    const tab = await context.newPage();
    await tab.goto(BOOK);
    await expect(tab.getByRole('heading', { name: 'What kind of session are you looking for?' })).toBeVisible();
    await expect(tab.getByRole('dialog', { name: /WhatsApp number/ })).toHaveCount(0);
    await tab.close();
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('from the listing\'s card straight to Book: Session booked', async ({ page, baseURL }) => {
  const { api, checkout } = await startJourney(page, { baseURL, signedIn: true });
  await page.goto(LISTING);
  await card(page, THERAPIST_SLUG).getByRole('link', { name: 'Book now' }).click();
  await expect(page).toHaveURL((u) => u.pathname === BOOK);
  await bookAndPay(page, { api, checkout });
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
});

test('from Home\'s card straight to Book: Session booked', async ({ page, baseURL }) => {
  const { api, checkout } = await startJourney(page, { baseURL, signedIn: true });
  await page.goto('/');
  await expect(page.locator('[data-therapist-card]')).toHaveCount(6);
  await card(page, THERAPIST_SLUG).getByRole('link', { name: 'Book now' }).click();
  await expect(page).toHaveURL((u) => u.pathname === BOOK);
  await bookAndPay(page, { api, checkout });
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
});

test('/therapist-profile is one 308: to the profile for a known id, else the listing', async ({ request }) => {
  const hop = async (path) => {
    const r = await request.get(path, { maxRedirects: 0 });
    return { status: r.status(), location: r.headers().location };
  };
  expect(await hop(`/therapist-profile?doctor=${THERAPIST.id}`)).toEqual({ status: 308, location: `/service-page/${THERAPIST_SLUG}` });
  expect(await hop(`/therapist-profile?doctor=${THERAPIST_SLUG}`)).toEqual({ status: 308, location: `/service-page/${THERAPIST_SLUG}` });
  expect(await hop('/therapist-profile?doctor=no-such-therapist')).toEqual({ status: 308, location: LISTING });
  expect(await hop('/therapist-profile')).toEqual({ status: 308, location: LISTING });
  // One hop: where it points answers 200 itself.
  expect((await request.get(`/service-page/${THERAPIST_SLUG}`, { maxRedirects: 0 })).status()).toBe(200);
});

test('/payment/success: a confirmed order is Booked, then its session; an unknown order never shows a success', async ({ page, baseURL }) => {
  test.setTimeout(150_000);
  const confirmed = {
    orderId: ORDER_ID, status: 'COMPLETED', message: 'Booking confirmed', failureReason: null,
    payment: { status: 'success', amount: 1500 },
    session: { id: SESSION_ID, status: 'booked' },
    slotDetails: { psychologistId: THERAPIST.id },
  };
  const { api } = await startJourney(page, { baseURL, signedIn: true, overrides: { [`GET /payment/booking-status/${ORDER_ID}`]: confirmed } });

  await test.step('a confirmed order: Session booked, then the session page untapped', async () => {
    await page.goto(`/payment/success?razorpay_order_id=${ORDER_ID}&razorpay_payment_id=pay_1&razorpay_signature=sig`);
    await expect(page.getByText('Session booked', { exact: true })).toBeVisible();
    await expect(page.getByText(/Payment Successful/i)).toHaveCount(0);
    await scanScreen(page, 'Payment success · Session booked');
    await expect(page).toHaveURL(new RegExp(`/profile/sessions/${SESSION_ID}$`));
  });

  await test.step('an unknown order: Confirming while it checks, then "Something went wrong", never a success', async () => {
    await page.goto('/payment/success?razorpay_order_id=order_Unknown0001&razorpay_payment_id=pay_2&razorpay_signature=sig');
    await expect(page.locator('[data-booking-state="confirming"]')).toBeVisible();
    await scanScreen(page, 'Payment success · confirming');
    // Ten tries two seconds apart, as the page always waited.
    await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible({ timeout: 40_000 });
    // The mock's 404 reaches the page as a thrown read, so it is today's catch branch's line.
    await expect(page.getByText(/Could not verify booking status|Error checking booking status/)).toBeVisible();
    await expect(page.getByText('Session booked', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'View my sessions' })).toBeVisible();
    await scanScreen(page, 'Payment success · could not verify');
  });

  // The unknown order's reads are the mock's 404 answer, not a missing route.
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
});

test('/payment/failure: one "Try again", to the therapist\'s booking when the order names one, else the listing', async ({ page, baseURL }) => {
  const named = { orderId: ORDER_ID, status: 'FAILED', payment: { status: 'failed' }, session: null, slotDetails: { psychologistId: THERAPIST.id } };
  const { api } = await startJourney(page, { baseURL, overrides: { [`GET /payment/booking-status/${ORDER_ID}`]: named } });
  const tryAgain = page.getByRole('link', { name: 'Try again' });

  await test.step('with an order that names the therapist', async () => {
    await page.goto(`/payment/failure?razorpay_order_id=${ORDER_ID}&error_description=Card%20declined`);
    await expect(page.getByRole('heading', { name: 'Payment didn’t go through' })).toBeVisible();
    await expect(tryAgain).toHaveAttribute('href', BOOK);
    const result = page.locator('[data-payment-result="failure"]');
    await expect(result.getByRole('button')).toHaveCount(0);
    await expect(result.getByRole('link')).toHaveCount(1);
    await expect(page.getByText(/automatically released|holding your slot/i)).toHaveCount(0);
    await scanScreen(page, 'Payment failure');
    // Signed out, a Book link opens the number check in place (Q6), as every Book link does.
    await tryAgain.click();
    await expect(page.getByRole('dialog', { name: /WhatsApp number/ })).toBeVisible();
  });

  await test.step('with no order id', async () => {
    await page.goto('/payment/failure');
    await expect(page.getByRole('heading', { name: 'Payment didn’t go through' })).toBeVisible();
    await expect(tryAgain).toHaveAttribute('href', LISTING);
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
});
