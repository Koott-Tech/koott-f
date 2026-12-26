// A visitor buys a plan and books with it (story 8.2, requirements 1, 2, 3, 6, 7, 9;
// UJ-4), on the production build with the mock backend (koott-b 8.2-B's shapes) and
// Razorpay's test-mode stub. Nothing reaches Razorpay.
//
// UJ-4, signed out, with analytics consent, at 390 and 1280: Pricing (PlanCard grid,
// a plan that can't be bought online opens WhatsApp, a retired plan is not there) →
// Buy Now → the login sheet → the checkout sheet with no second tap → Pay at the
// server's price (create-order names the plan, sends its price only as the check
// value, no coupon; Razorpay opens with the answer's order, amount and key) →
// "Your plan is ready" → See my plans → the plan's row → Book → the plan offered on
// the plan step → a time → Confirm booking (nothing to pay) → Session booked → the
// row says one fewer and the therapist. plan_selected, checkout_started and
// payment_opened are sent once each, item kind plan, value 4500.
//
// Refusals: PRICE_NOT_SET (chat in place of Pay), PRICE_MISMATCH (koott-b's message),
// a declined payment (Booking's Failed words, nothing granted); and koott-b's booking
// refusals PLAN_NOT_FOR_THERAPIST, PLAN_USED_UP and PLAN_EXPIRED shown as it words
// them. An ended plan says Expired with no Book and is not offered; a plan for
// another kind of therapist is not offered.
//
// The buyable plans are the mock's made-up two (fixtures/plans.mjs BUYABLE_PLANS),
// switched on for the Next server's own read (PUT /__switch, then the `plans` tag
// expired as koott-b's hook would) and for the browser's mock. They come after the
// six seeded plans, so the Pricing card checks elsewhere (staff-plans) read the
// first six.

import { expect, test } from '@playwright/test';
import { FIXED_NOW_MS } from '../support/mock/clock.mjs';
import { MOCK_ORIGIN } from '../support/mock/api.mjs';
import { E2E_REVALIDATE_SECRET } from '../support/mock/env.mjs';
import { LOGIN_CODE, LOGIN_PHONE } from '../support/mock/fixtures/auth.mjs';
import { PLAN_PURCHASE_ID, PLAN_ORDER_ID, PRICE_MISMATCH_MESSAGE } from '../support/mock/fixtures/payments.mjs';
import { THERAPIST, THERAPISTS, THERAPIST_SLUG } from '../support/mock/fixtures/therapists.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const PRICING = '/plans-pricing';
const BOOK = `/book/${THERAPIST_SLUG}`;
const CARE = 'Care Pack (e2e)';
const VALID_UNTIL = 'Valid until 06 Feb 2027'; // 8 Dec 2026 + 60 days, India's day
const PLAN_PRICE_NOT_SET = "This plan can't be bought online right now. Chat with us to buy it.";
const FUNNEL = ['plan_selected', 'checkout_started', 'payment_opened'];

/** A visitor who said yes to analytics (the journeys' default is no). */
const consentToAnalytics = (target) => target.addInitScript((at) => {
  try {
    localStorage.setItem('koott_consent', JSON.stringify({ analytics: true, advertising: false, version: 'v2', at }));
  } catch (_) { /* storage blocked */ }
}, FIXED_NOW_MS);

const sentEvents = (api) => api.requests
  .filter((r) => r.method === 'POST' && r.path === '/analytics/events')
  .flatMap((r) => r.body?.events || []);

/** The Next server's mock sells the two made-up plans; Pricing's cache is cleared and re-read. */
async function sellBuyablePlans(request) {
  const sw = await request.put(`${MOCK_ORIGIN}/__switch`, { data: { buyablePlans: true } });
  expect(sw.ok()).toBe(true);
  const r = await request.post('/api/revalidate', { headers: { 'x-revalidate-secret': E2E_REVALIDATE_SECRET }, data: { tags: ['plans'] } });
  expect(r.status()).toBe(200);
  await expect.poll(async () => (await (await request.get(PRICING)).text()).includes(CARE), { timeout: 30_000 }).toBe(true);
}

/** Start a journey whose browser mock sells the same plans. */
async function start(page, baseURL, opts = {}) {
  const out = await startJourney(page, { baseURL, ...opts });
  out.api.state.switches.buyablePlans = true;
  return out;
}

const card = (page, name) => page.locator('[data-plan-card]').filter({ has: page.getByRole('heading', { level: 2, name, exact: true }) });
const checkoutSheet = (page) => page.getByRole('dialog', { name: CARE });

/** A plan bought earlier, as koott-b's grant writes it (fixtures/payments.mjs grantPlan). */
const purchase = (over = {}) => {
  const expires = new Date(FIXED_NOW_MS + 60 * 864e5).toISOString();
  return {
    id: PLAN_PURCHASE_ID, payment_order_id: PLAN_ORDER_ID, package_id: null,
    plan_id: '5b0c3a1e-0009-4a00-8000-000000000009', plan_name: CARE, plan_slug: 'e2e-care-pack', plan_therapist_types: [],
    psychologist_id: null, psychologist: null, total_sessions: 3, remaining_sessions: 3, remaining_sessions_for_booking: 3,
    completed_sessions: 0, validity_days: 60, valid_until: expires, expires_at: expires,
    purchased_at: new Date(FIXED_NOW_MS).toISOString(), price: 4500, total_amount: 4500, amount_paid: 4500, currency: 'INR', package: null,
    ...over,
  };
};

/** On Book, signed in: Individual → the plan step → the plan → 3:00 PM → Review. */
async function toReviewWithPlan(page, label) {
  await expect(page.getByRole('heading', { name: 'What kind of session are you looking for?' })).toBeVisible();
  await page.getByRole('button', { name: 'Individual therapy' }).click();
  await expect(page.getByRole('heading', { name: 'Select session plan' })).toBeVisible();
  await page.getByRole('button', { name: label }).click();
  await expect(page.getByRole('heading', { name: 'Select slot' })).toBeVisible();
  await page.getByRole('group', { name: 'Free start times' }).getByRole('button', { name: '3:00 PM' }).click();
  await expect(page.getByRole('heading', { name: 'Review', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Confirm booking' })).toBeVisible();
}

for (const size of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) {
  test(`UJ-4 at ${size.width}: Pricing → Buy Now signed out → login → checkout → paid → My plans → booked from the plan`, async ({ context, request, baseURL }) => {
    await sellBuyablePlans(request);
    const { api, checkout } = await start(context, baseURL);
    await consentToAnalytics(context);
    const page = await context.newPage();
    await page.setViewportSize(size);

    await test.step('Pricing: today\'s words on PlanCard; WhatsApp for a plan not sold online; no retired plan', async () => {
      const res = await page.goto(PRICING);
      expect(res.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Choose your pricing plan');
      await expect(card(page, CARE).getByRole('button', { name: 'Buy Now' })).toBeVisible();
      const ask = card(page, 'Wellbeing').getByRole('link', { name: 'Ask about this plan' });
      await expect(ask).toHaveAttribute('href', /^https:\/\/wa\.me\/918606040400\?text=/);
      await expect(ask).toHaveAttribute('target', '_blank');
      await expect(card(page, 'Single Session').getByRole('link', { name: 'Buy Now' })).toHaveAttribute('href', '/book-malayali-psychologists');
      await expect(page.getByText('Starter Pack (e2e)')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no sideways scroll').toBe(true);
      await scanScreen(page, `Pricing @${size.width}`);
    });

    await test.step('Buy Now signed out: the login sheet, then the checkout with no second tap', async () => {
      await card(page, CARE).getByRole('button', { name: 'Buy Now' }).click();
      const login = page.getByRole('dialog', { name: 'Sign in to Koott' });
      await expect(login.getByRole('heading', { name: 'Enter your WhatsApp number' })).toBeVisible();
      await login.getByRole('textbox', { name: /WhatsApp number/ }).fill(LOGIN_PHONE);
      await login.getByRole('button', { name: 'Continue' }).click();
      await login.getByRole('textbox', { name: 'Digit 1 of 6' }).pressSequentially(LOGIN_CODE);
      await expect(login).toBeHidden();
      const sheet = checkoutSheet(page);
      await expect(sheet).toBeVisible();
      await expect(sheet.getByText('3 sessions · Valid for 60 days')).toBeVisible();
      await expect(sheet.getByRole('button', { name: 'Pay ₹4,500' })).toBeVisible();
      expect(api.requests.filter((r) => r.path === '/payment/create-order')).toHaveLength(0);
      await expect(page.locator('[data-live-announcer] [role="img"]')).toHaveCount(0, { timeout: 10_000 });
      await scanScreen(page, `Plan checkout @${size.width}`, { include: '[role="dialog"]' });
    });

    await test.step('Pay: the order names the plan; Razorpay opens with the server\'s answer only', async () => {
      await checkoutSheet(page).getByRole('button', { name: 'Pay ₹4,500' }).click();
      await expect.poll(() => checkout.opened()).toHaveLength(1);
      const order = api.requests.find((r) => r.path === '/payment/create-order');
      expect(order.body).toMatchObject({ planSlug: 'e2e-care-pack', amount: 4500 });
      expect(order.body).not.toHaveProperty('couponCode');
      expect(order.body).not.toHaveProperty('psychologistId');
      const [opened] = await checkout.opened();
      expect(opened).toMatchObject({ order_id: PLAN_ORDER_ID, amount: 450000, currency: 'INR' });
      expect(opened.key).toBeTruthy();
      await expect(page.getByRole('heading', { name: 'Your plan is ready' })).toBeVisible();
      await expect(page.getByText(VALID_UNTIL)).toBeVisible();
      expect(api.requests.filter((r) => r.path === '/payment/success')).toHaveLength(1);
      expect(api.state.planPurchases).toHaveLength(1);
      await scanScreen(page, `Plan ready @${size.width}`, { include: '[role="dialog"]' });
    });

    await test.step('the funnel: plan_selected, checkout_started, payment_opened once each, item kind plan', async () => {
      await expect.poll(() => sentEvents(api).filter((e) => e.name === 'payment_opened').length, { timeout: 20_000 }).toBe(1);
      const events = sentEvents(api).filter((e) => FUNNEL.includes(e.name));
      expect(events.map((e) => e.name)).toEqual(FUNNEL);
      for (const e of events) {
        expect(e.props, e.name).toEqual({ item_kind: 'plan' });
        expect(e.value, e.name).toBe(4500);
      }
    });

    await test.step('See my plans: the plan\'s row', async () => {
      await page.getByRole('link', { name: 'See my plans' }).click();
      await expect(page).toHaveURL((u) => u.pathname === '/profile/packages');
      const row = page.locator('[data-plan-purchase]').filter({ hasText: CARE });
      await expect(row.getByText('3 of 3 sessions left')).toBeVisible();
      await expect(row.getByText(VALID_UNTIL)).toBeVisible();
      await expect(row.getByRole('link', { name: 'Book a session' })).toHaveAttribute('href', '/book-malayali-psychologists');
      await scanScreen(page, `My Packages with a plan @${size.width}`);
    });

    await test.step('Book with Meera from the plan: nothing to pay', async () => {
      await page.goto(BOOK);
      await toReviewWithPlan(page, `${CARE} · 3 left`);
      await page.getByRole('button', { name: 'Confirm booking' }).click();
      await expect(page.getByText('Session booked', { exact: true })).toBeVisible();
      const booked = api.requests.filter((r) => r.path === '/clients/book-remaining-session');
      expect(booked).toHaveLength(1);
      expect(booked[0].body).toMatchObject({ package_id: PLAN_PURCHASE_ID, psychologist_id: THERAPIST.id, scheduled_date: '2026-12-08' });
      expect(api.requests.filter((r) => r.path === '/payment/create-order')).toHaveLength(1);
      expect(await checkout.opened()).toHaveLength(1);
      // The booking's own events as 4.2 sends a package booking: item kind package, nothing to pay.
      await expect.poll(() => sentEvents(api).filter((e) => e.name === 'checkout_started').length, { timeout: 20_000 }).toBe(2);
      const booking = sentEvents(api).filter((e) => FUNNEL.includes(e.name)).slice(3);
      expect(booking.map((e) => [e.name, e.props?.item_kind, e.value])).toEqual([['plan_selected', 'package', 0], ['checkout_started', 'package', 0]]);
    });

    await test.step('the row: one fewer, and the therapist it is now with', async () => {
      await page.goto('/profile/packages');
      const row = page.locator('[data-plan-purchase]').filter({ hasText: CARE });
      await expect(row.getByText('2 of 3 sessions left')).toBeVisible();
      await expect(row.getByText('Meera Nair')).toBeVisible();
      await expect(row.getByRole('link', { name: 'Book a session' })).toHaveAttribute('href', `${BOOK}?package=${PLAN_PURCHASE_ID}`);
    });

    expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  });
}

test('create-order refusals: PRICE_NOT_SET offers chat, PRICE_MISMATCH says koott-b\'s words; a declined payment grants nothing', async ({ page, request, baseURL }) => {
  await sellBuyablePlans(request);
  const overrides = {};
  const { api, checkout } = await startJourney(page, { baseURL, signedIn: true, overrides });
  await page.goto(PRICING);
  const sheet = checkoutSheet(page);

  await test.step('PRICE_NOT_SET (koott-b no longer sells it): its message and Chat with us; no Razorpay', async () => {
    // The browser's mock does not know the plan: koott-b answers PRICE_NOT_SET.
    api.state.switches.buyablePlans = false;
    await card(page, CARE).getByRole('button', { name: 'Buy Now' }).click();
    await sheet.getByRole('button', { name: 'Pay ₹4,500' }).click();
    await expect(sheet.getByRole('alert')).toHaveText(PLAN_PRICE_NOT_SET);
    await expect(sheet.getByRole('link', { name: 'Chat with us' })).toHaveAttribute('href', /^https:\/\/wa\.me\/918606040400\?text=/);
    await expect(sheet.getByRole('button', { name: /^Pay/ })).toHaveCount(0);
    expect(await checkout.opened()).toHaveLength(0);
    await scanScreen(page, 'Plan checkout · PRICE_NOT_SET', { include: '[role="dialog"]' });
    await sheet.getByRole('button', { name: 'Close' }).click();
    await expect(sheet).toBeHidden();
    api.state.switches.buyablePlans = true;
  });

  await test.step('PRICE_MISMATCH: koott-b\'s message; Pay stays', async () => {
    overrides['POST /payment/create-order'] = (ctx) => ctx.raw(400, { success: false, message: PRICE_MISMATCH_MESSAGE, error: 'PRICE_MISMATCH', code: 'PRICE_MISMATCH', expectedPrice: 4700 });
    await card(page, CARE).getByRole('button', { name: 'Buy Now' }).click();
    await sheet.getByRole('button', { name: 'Pay ₹4,500' }).click();
    await expect(sheet.getByRole('alert')).toHaveText(PRICE_MISMATCH_MESSAGE);
    await expect(sheet.getByRole('button', { name: 'Pay ₹4,500' })).toBeEnabled();
    expect(await checkout.opened()).toHaveLength(0);
    delete overrides['POST /payment/create-order'];
  });

  await test.step('declined: "Payment didn\'t go through" with Try again; no plan granted', async () => {
    await checkout.setOutcome('fail');
    await sheet.getByRole('button', { name: 'Pay ₹4,500' }).click();
    await expect(sheet.getByRole('heading', { name: 'Payment didn’t go through' })).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Try again' })).toBeVisible();
    expect(api.requests.filter((r) => r.path === '/payment/success')).toHaveLength(0);
    expect(api.state.planPurchases || []).toHaveLength(0);
    await scanScreen(page, 'Plan checkout · failed', { include: '[role="dialog"]' });
  });

  await test.step('Try again pays: a new order, then ready', async () => {
    await checkout.setOutcome('success');
    await sheet.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { name: 'Your plan is ready' })).toBeVisible();
    expect(api.state.planPurchases).toHaveLength(1);
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
});

test('402 NOT_PAID: Razorpay has not confirmed the payment yet, so the sheet does not say that it was received (5.7)', async ({ page, request, baseURL }, info) => {
  await sellBuyablePlans(request);
  const overrides = {
    'POST /payment/success': (ctx) => ctx.raw(402, { success: false, code: 'NOT_PAID', message: 'Razorpay has not confirmed this payment, so nothing is booked or added yet.' }),
  };
  const { api, checkout } = await start(page, baseURL, { signedIn: true, overrides });
  await page.goto(PRICING);
  await card(page, CARE).getByRole('button', { name: 'Buy Now' }).click();
  const sheet = checkoutSheet(page);
  await sheet.getByRole('button', { name: 'Pay ₹4,500' }).click();
  await expect.poll(() => checkout.opened()).toHaveLength(1);
  await expect(sheet.getByRole('heading', { name: 'Payment not confirmed yet' })).toBeVisible({ timeout: 60_000 });
  await expect(sheet.getByText('Razorpay has not confirmed this payment, so your plan is not added yet. If money left your account, we add the plan or send the money back. Please look at My plans in a few minutes before you pay again.')).toBeVisible();
  await expect(page.getByText('Payment received')).toHaveCount(0);
  await expect(sheet.locator('[data-plan-checkout] svg')).toHaveCount(0);
  await expect(sheet.getByRole('link', { name: 'See my plans' })).toBeVisible();
  expect(api.state.planPurchases || []).toHaveLength(0);
  await page.screenshot({ path: info.outputPath('not-confirmed.png') });
  await scanScreen(page, 'Plan checkout · not confirmed', { include: '[role="dialog"]' });
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
});

test('booking refusals from koott-b are shown as it words them; an ended plan says Expired and is not offered', async ({ page, baseURL }) => {
  const { api } = await start(page, baseURL, { signedIn: true });
  const OTHER = THERAPISTS[1];
  api.state.planPurchases = [
    purchase(),
    purchase({ id: 'c0ffee00-8282-4a1b-9c08-0000000000e1', plan_name: 'Ended Pack (e2e)', expires_at: '2026-12-01T00:00:00.000Z', valid_until: '2026-12-01T00:00:00.000Z' }),
    purchase({ id: 'c0ffee00-8282-4a1b-9c08-0000000000c1', plan_name: 'Couples Pack (e2e)', plan_therapist_types: ['couples-therapist'] }),
  ];

  await test.step('My Packages: the ended plan says Expired and has no Book', async () => {
    await page.goto('/profile/packages');
    const ended = page.locator('[data-plan-purchase]').filter({ hasText: 'Ended Pack (e2e)' });
    await expect(ended.getByText('Expired')).toBeVisible();
    await expect(ended.getByRole('link', { name: 'Book a session' })).toHaveCount(0);
  });

  await test.step('Book: only the plan that covers Meera is offered', async () => {
    await page.goto(BOOK);
    await page.getByRole('button', { name: 'Individual therapy' }).click();
    await expect(page.getByRole('heading', { name: 'Select session plan' })).toBeVisible();
    await expect(page.locator('[data-owned-plan]')).toHaveCount(1);
    await expect(page.getByRole('button', { name: `${CARE} · 3 left` })).toBeVisible();
    await scanScreen(page, 'Booking · plan step with a plan');
    await page.getByRole('button', { name: `${CARE} · 3 left` }).click();
    await page.getByRole('group', { name: 'Free start times' }).getByRole('button', { name: '3:00 PM' }).click();
    await expect(page.getByRole('button', { name: 'Confirm booking' })).toBeVisible();
  });

  const confirmRefused = async (message) => {
    await page.getByRole('button', { name: 'Confirm booking' }).click();
    await expect(page.getByText(message, { exact: true })).toBeVisible();
    await expect(page.getByText('Session booked', { exact: true })).toHaveCount(0);
  };

  await test.step('PLAN_NOT_FOR_THERAPIST: bound to another therapist meanwhile', async () => {
    api.state.planBindings = { [PLAN_PURCHASE_ID]: OTHER.id };
    await confirmRefused("This plan can't be used with this therapist.");
    api.state.planBindings = {};
  });

  await test.step('PLAN_USED_UP: its sessions booked meanwhile', async () => {
    api.state.planBookings = [1, 2, 3].map((n) => ({ packageId: PLAN_PURCHASE_ID, sessionId: `e2e-used-${n}` }));
    await confirmRefused('All sessions in this plan are used.');
    api.state.planBookings = [];
  });

  await test.step('PLAN_EXPIRED: ended meanwhile', async () => {
    api.state.planPurchases[0] = purchase({ expires_at: '2026-12-01T00:00:00.000Z' });
    await confirmRefused('This plan has ended, so its sessions can no longer be booked.');
    await scanScreen(page, 'Booking · review, plan refused');
  });

  // A 403 refusal (PLAN_NOT_FOR_THERAPIST) did not sign the client out.
  expect(await page.evaluate(() => localStorage.getItem('userData'))).not.toBeNull();
  expect(api.requests.filter((r) => r.path === '/payment/create-order')).toHaveLength(0);
  expect(api.state.addedSessions || []).toHaveLength(0);
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
});
