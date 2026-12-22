// Story 6.1 in a real browser, on a production build with all three platforms on and
// made-up ids (playwright.conversions.config.mjs says how nothing can leave):
//
//   1  one payment, one conversion: booked in place, confirmed late, a plan, an
//      assessment; then reloaded, opened days later, a second tab, two tabs at once,
//      a blocked script; and none for a payment that did not go through
//   2  no consent, no advertising: not a request, a hint or a cookie; a yes taken back
//      stops it and cleans up
//   3  nothing about health leaves: every request of a visit that began on a condition
//      page is searched
//   5  /thank-you-page counts nothing
// Requirement 4 (off by default) is e2e/journeys/advertising-off.journey.mjs, on the
// journeys' build, which has no ids.

import { expect, test } from '@playwright/test';
import { FIXED_NOW_MS } from '../support/mock/clock.mjs';
import { MOCK_ORIGIN } from '../support/mock/api.mjs';
import { installMockBackend } from '../support/mock/browser.mjs';
import { E2E_REVALIDATE_SECRET } from '../support/mock/env.mjs';
import { BOOKED_SESSION_ID, ORDER_ID, PAYMENT_ID, PLAN_ORDER_ID, TEST_SIGNATURE } from '../support/mock/fixtures/payments.mjs';
import { THERAPIST, THERAPIST_SLUG } from '../support/mock/fixtures/therapists.mjs';
import { signIn } from '../support/mockBackend.mjs';
import { stubRazorpay } from '../journeys/support/razorpay-stub.mjs';
import { stubVendors } from './vendor-stubs.mjs';

const BOTH = { analytics: true, advertising: true };
const NONE = { analytics: false, advertising: false };
const PAYMENT_ROW = 'e2e-payment-0001'; // the mock's payments row id
const PLAN = 'Care Pack (e2e)';
const RESULT = `/payment/success?razorpay_order_id=${ORDER_ID}&razorpay_payment_id=${PAYMENT_ID}&razorpay_signature=${TEST_SIGNATURE}`;
const STATUS = `GET /payment/booking-status/${ORDER_ID}`;
const DAY = 86_400_000;

/** A client, signed in, whose cookie choice was made before (null: never asked). */
async function visit(context, baseURL, { consent = BOTH, overrides = {}, payment = 'success', blockGoogle } = {}) {
  await context.clock.install({ time: FIXED_NOW_MS });
  await context.addInitScript(({ choice, at }) => {
    sessionStorage.setItem('koott_splash_seen', '1');
    // Once only: the test changes the choice itself later on.
    if (choice && !localStorage.getItem('koott_consent')) localStorage.setItem('koott_consent', JSON.stringify({ ...choice, version: 'v1', at }));
  }, { choice: consent, at: FIXED_NOW_MS });
  const api = await installMockBackend(context, { appOrigin: baseURL, overrides });
  const checkout = await stubRazorpay(context, { outcome: payment });
  const vendors = await stubVendors(context, { blockGoogle });
  await signIn(context, 'client');
  return { api, checkout, vendors, page: await context.newPage() };
}

const statusReads = (api) => api.requests.filter((r) => r.path.startsWith('/payment/booking-status/'));
const record = (page, order = ORDER_ID) => page.evaluate((o) => JSON.parse(localStorage.getItem('koott_conversions') || '{}')[o] || null, order);
const cookieNames = async (context) => (await context.cookies()).map((c) => c.name);

/** From a therapist's Book page (or `/book/<slug>` itself) to Review. */
async function toReview(page) {
  await expect(page.getByRole('heading', { name: 'What kind of session are you looking for?' })).toBeVisible();
  await page.getByRole('button', { name: 'Individual therapy' }).click();
  await page.getByRole('tab', { name: 'Single' }).click();
  await page.getByRole('button', { name: /^1 session\b.*₹1,500/ }).click();
  await page.getByRole('group', { name: 'Free start times' }).getByRole('button', { name: '3:00 PM' }).click();
  await page.getByRole('tab', { name: 'Online' }).click();
  await page.getByRole('button', { name: 'Video call' }).click();
  await expect(page.getByRole('heading', { name: 'Booking for' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Review and pay' })).toBeVisible();
}
async function book(page) {
  await page.goto(`/book/${THERAPIST_SLUG}`);
  await toReview(page);
  await page.getByRole('button', { name: 'Pay ₹1,500' }).click();
}
/** The page's own timers and requests get this long to send something they should not. */
const settle = (page, ms = 5000) => page.waitForTimeout(ms);

/** Exactly one conversion on Google Ads and one purchase on Analytics; none from the pixel. */
async function expectCounted(vendors, { value = '1500', id = PAYMENT_ROW, times = 1 } = {}) {
  await expect.poll(() => [vendors.ads().length, vendors.purchases().length], { timeout: 40_000 }).toEqual([times, times]);
  const page = { dl: expect.stringMatching(/^http:\/\/localhost:\d+\/payment\/success$/), dt: 'Page | Koott', dr: '' };
  const money = { value, currency: 'INR', transaction_id: id };
  // toEqual: these fields and no others.
  for (const r of vendors.ads()) expect(r.params).toEqual({ en: 'conversion', label: 'TestLabel', ...page, ...money });
  for (const r of vendors.purchases()) expect(r.params).toEqual({ tid: 'G-TEST000000', en: 'purchase', ...page, ...money });
  expect(vendors.meta('Purchase')).toEqual([]);
}
const expectNotCounted = (vendors) => expect([vendors.ads(), vendors.purchases(), vendors.meta('Purchase')]).toEqual([[], [], []]);

test.describe('one payment, one conversion', () => {
  test('booked in place: one, and still one after a reload, days later, and in a second tab', async ({ context, baseURL }) => {
    const { api, vendors, page } = await visit(context, baseURL);
    await book(page);
    await expect(page.getByText('Session booked', { exact: true })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/profile/sessions/${BOOKED_SESSION_ID}$`));
    await expectCounted(vendors);
    await expect.poll(() => record(page)).toMatchObject({ ads: 'sent', analytics: 'sent' });
    const reads = statusReads(api).length;
    expect(reads).toBe(1);

    await test.step('the result page, opened and reloaded', async () => {
      await page.goto(RESULT);
      await expect(page.getByText('Session booked', { exact: true })).toBeVisible();
      await page.goto(RESULT);
      await page.reload();
      await expect(page.getByText('Session booked', { exact: true })).toBeVisible();
      await settle(page);
      await expectCounted(vendors);
    });

    await test.step('three days later, and in a second tab', async () => {
      await context.clock.setSystemTime(FIXED_NOW_MS + 3 * DAY);
      await page.goto(RESULT);
      const tab = await context.newPage();
      await tab.goto(RESULT);
      await settle(tab);
      await expectCounted(vendors);
    });
    expect(api.cspViolations, 'the policy allows the hosts of the platforms that are on').toEqual([]);
  });

  test('two tabs on the result page at the same moment: one', async ({ context, baseURL }) => {
    const { api, vendors, page } = await visit(context, baseURL);
    api.state.order = { orderId: ORDER_ID, amount: 1500, status: 'success', psychologistId: THERAPIST.id, scheduledDate: '2026-12-08', scheduledTime: '15:00:00' };
    const tab = await context.newPage();
    await Promise.all([page.goto(RESULT), tab.goto(RESULT)]);
    await expectCounted(vendors);
    await settle(page);
    await expectCounted(vendors);
  });

  test('confirmed late: handed over to the result page, pending at first, then one', async ({ context, baseURL }) => {
    const overrides = { 'POST /payment/success': (ctx) => ctx.raw(504, { success: false, message: 'Gateway timeout' }) };
    const { api, vendors, page } = await visit(context, baseURL, { overrides });
    await book(page);
    await expect(page).toHaveURL((u) => u.pathname === '/payment/success');
    await expect(page.locator('[data-booking-state="confirming"]')).toBeVisible();
    await settle(page, 2000);
    expectNotCounted(vendors);
    api.state.order.status = 'success'; // the payment message arrives
    await expect(page.getByText('Session booked', { exact: true })).toBeVisible();
    await expectCounted(vendors);
    // The message arrives a second time: koott-b's row is the same, and so is the count.
    api.state.order.status = 'success';
    await page.goto(RESULT);
    await settle(page);
    await expectCounted(vendors);
  });

  test('an assessment (paid for good, with no session): one', async ({ context, baseURL }) => {
    const paid = {
      orderId: ORDER_ID, status: 'PAYMENT_SUCCESS', message: 'Payment successful, creating session...', failureReason: null,
      payment: { id: PAYMENT_ROW, status: 'success', amount: 2500 }, session: null, slotDetails: null,
    };
    const { vendors, page } = await visit(context, baseURL, { overrides: { [STATUS]: paid } });
    await page.goto(RESULT);
    await expectCounted(vendors, { value: '2500' });
    await page.reload();
    await settle(page, 20_000);
    await expectCounted(vendors, { value: '2500' });
  });

  test('a plan, paid in its sheet: one', async ({ context, request, baseURL }) => {
    // As plan.journey does: the Next server's mock sells the made-up plan, and Pricing is read again.
    expect((await request.put(`${MOCK_ORIGIN}/__switch`, { data: { buyablePlans: true } })).ok()).toBe(true);
    expect((await request.post('/api/revalidate', { headers: { 'x-revalidate-secret': E2E_REVALIDATE_SECRET }, data: { tags: ['plans'] } })).status()).toBe(200);
    await expect.poll(async () => (await (await request.get('/plans-pricing')).text()).includes(PLAN), { timeout: 30_000 }).toBe(true);

    const status = {
      orderId: PLAN_ORDER_ID, status: 'PAYMENT_SUCCESS', message: 'Payment successful, creating session...', failureReason: null,
      payment: { id: 'e2e-plan-payment-0001', status: 'success', amount: 4500 }, session: null, slotDetails: null,
    };
    const { api, vendors, page } = await visit(context, baseURL, { overrides: { [`GET /payment/booking-status/${PLAN_ORDER_ID}`]: status } });
    api.state.switches.buyablePlans = true;
    await page.goto('/plans-pricing');
    await page.locator('[data-plan-card]').filter({ has: page.getByRole('heading', { level: 2, name: PLAN, exact: true }) }).getByRole('button', { name: 'Buy Now' }).click();
    await page.getByRole('dialog', { name: PLAN }).getByRole('button', { name: 'Pay ₹4,500' }).click();
    await expect(page.getByRole('heading', { name: 'Your plan is ready' })).toBeVisible();
    await expectCounted(vendors, { value: '4500', id: 'e2e-plan-payment-0001' });
  });

  test('Google\'s script blocked: the booking is as always; the next visit sends it once', async ({ context, baseURL }) => {
    const { vendors, page } = await visit(context, baseURL, { blockGoogle: true });
    await book(page);
    await expect(page.getByText('Session booked', { exact: true })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/profile/sessions/${BOOKED_SESSION_ID}$`));
    await settle(page);
    expectNotCounted(vendors);
    expect(await record(page)).toBeNull();
    vendors.state.blockGoogle = false;
    await page.goto(RESULT);
    await expectCounted(vendors);
  });
});

test.describe('no payment, no conversion', () => {
  test('a declined card', async ({ context, baseURL }) => {
    const { api, vendors, page } = await visit(context, baseURL, { payment: 'fail' });
    await book(page);
    await expect(page.getByRole('heading', { name: 'Payment didn’t go through' })).toBeVisible();
    await settle(page);
    expectNotCounted(vendors);
    expect(statusReads(api)).toEqual([]);
  });

  for (const [name, status, payment] of [
    ['still pending', 'PAYMENT_PENDING', 'pending'],
    ['failed', 'FAILED', 'failed'],
    ['slot taken and refunded', 'SLOT_TAKEN', 'refunded'],
    ['slot taken, its refund failed', 'SLOT_TAKEN', 'success'],
    ['refunded after the booking', 'COMPLETED', 'refunded'],
  ]) {
    test(`the result page, ${name}`, async ({ context, baseURL }) => {
      const answer = {
        orderId: ORDER_ID, status, message: '', failureReason: null, payment: { id: PAYMENT_ROW, status: payment, amount: 1500 },
        session: status === 'COMPLETED' ? { id: BOOKED_SESSION_ID, status: 'cancelled' } : null, slotDetails: null,
      };
      const { vendors, page } = await visit(context, baseURL, { overrides: { [STATUS]: answer } });
      await page.goto(RESULT);
      await settle(page, status === 'PAYMENT_PENDING' ? 25_000 : 10_000);
      expectNotCounted(vendors);
      expect(await record(page)).toBeNull();
    });
  }

  test('/thank-you-page leads to My sessions with its query, and counts nothing', async ({ context, baseURL }) => {
    const { api, vendors, page } = await visit(context, baseURL);
    await page.goto(`/thank-you-page?orderId=${ORDER_ID}`);
    await expect(page).toHaveURL((u) => u.pathname === '/profile/sessions' && u.search === `?orderId=${ORDER_ID}`);
    await expect.poll(() => vendors.pageViews().length).toBe(1);
    await settle(page);
    expectNotCounted(vendors);
    expect(statusReads(api)).toEqual([]);
    expect(vendors.log.filter((r) => r.text.includes(ORDER_ID))).toEqual([]);
  });
});

test.describe('no consent, no advertising', () => {
  for (const [name, consent] of [['declined', NONE], ['never answered', null]]) {
    test(`${name}: a visit, a booking and a payment`, async ({ context, baseURL }) => {
      const { api, vendors, page } = await visit(context, baseURL, { consent });
      await page.goto('/anxiety-treatment?gclid=TestClick1');
      expect(await page.locator('link[href*="google"], link[href*="facebook"]').count(), 'connection hints').toBe(0);
      await page.goto('/');
      await expect(page.locator('[data-therapist-card]')).toHaveCount(6);
      await book(page);
      await expect(page.getByText('Session booked', { exact: true })).toBeVisible();
      await settle(page);
      expect(vendors.advertising()).toEqual([]);
      expectNotCounted(vendors);
      // Declined: Google is not contacted at all. Never answered: today's default is analytics yes.
      if (consent) expect(vendors.log).toEqual([]);
      else expect(vendors.pageViews().length).toBeGreaterThan(0);
      expect(vendors.log.filter((r) => r.path === '/gtag/js' && r.params.id !== 'G-TEST000000')).toEqual([]);
      expect((await cookieNames(context)).filter((n) => /^(_gcl_|_gac_|_fb)/.test(n))).toEqual([]);
      expect(statusReads(api)).toEqual([]);

      // Said yes afterwards: the payment already made is not sent.
      await page.evaluate((c) => localStorage.setItem('koott_consent', JSON.stringify(c)), { ...BOTH, version: 'v1', at: 1 });
      await page.goto(RESULT);
      await settle(page);
      expectNotCounted(vendors);
    });
  }

  test('a yes taken back during the visit: the cookies go, and the payment after it is not sent', async ({ context, baseURL }) => {
    const { vendors, page } = await visit(context, baseURL);
    await page.goto('/');
    await expect.poll(() => vendors.meta('PageView').length).toBe(1);
    await expect.poll(async () => (await cookieNames(context)).filter((n) => /^(_gcl_|_fb)/.test(n)).sort()).toEqual(['_fbp', '_gcl_au']);

    // The cookie choices, as the settings link opens them.
    await page.evaluate(() => window.dispatchEvent(new Event('koott:consent-settings')));
    const choices = page.getByRole('dialog', { name: 'Cookie choices' });
    await choices.getByRole('checkbox', { name: /Advertising/ }).uncheck();
    await choices.getByRole('button', { name: 'Save choices' }).click();
    await expect(choices).toBeHidden();
    expect((await cookieNames(context)).filter((n) => /^(_gcl_|_fb)/.test(n))).toEqual([]);

    const before = vendors.advertising().length;
    await page.locator(`a[href="/book/${THERAPIST_SLUG}"]`).first().click(); // the same page load: both tags are still there
    await toReview(page);
    await page.getByRole('button', { name: 'Pay ₹1,500' }).click();
    await expect(page.getByText('Session booked', { exact: true })).toBeVisible();
    await settle(page);
    expectNotCounted(vendors);
    expect(vendors.advertising()).toHaveLength(before);
    expect((await cookieNames(context)).filter((n) => /^(_gcl_|_fb)/.test(n))).toEqual([]);
  });
});

test('nothing about health leaves: a visit from an ad to a condition page, to the paid booking', async ({ context, baseURL }) => {
  const { vendors, page } = await visit(context, baseURL);
  await page.goto('/anxiety-treatment?utm_source=google&utm_medium=cpc&utm_campaign=kerala&utm_term=panic+attack+help&utm_content=worry&gclid=TestClick1#sleep');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect.poll(() => vendors.pageViews().length).toBe(1);
  expect(vendors.advertising(), 'no advertising on a condition page').toEqual([]);

  // A plain page next: Google Ads joins and stores the click; the pixel stays away, because
  // the condition page is this page's referrer.
  await page.goto('/book-malayali-psychologists', { referer: page.url() });
  await expect(page.locator('[data-therapist-card]').first()).toBeVisible();
  await expect.poll(async () => (await cookieNames(context)).filter((n) => n.startsWith('_gcl_')).sort()).toEqual(['_gcl_au', '_gcl_aw']);
  expect(await page.evaluate(() => document.referrer)).toContain('/anxiety-treatment');
  expect(vendors.meta()).toEqual([]);

  await page.goto(`/service-page/${THERAPIST_SLUG}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Meera Nair');
  await book(page);
  await expect(page.getByText('Session booked', { exact: true })).toBeVisible();
  await expectCounted(vendors);
  await expect(page).toHaveURL(new RegExp(`/profile/sessions/${BOOKED_SESSION_ID}$`));
  await page.goto('/');
  await expect.poll(() => vendors.meta('PageView').length).toBe(1);
  await settle(page);

  const SECRETS = {
    condition: /anxiety|depress|treatment|sleep/i,
    therapist: new RegExp(`meera|nair|${THERAPIST_SLUG}|${THERAPIST.id}|counsellor`, 'i'),
    'session type or plan': /individual|therapy|video|couple|1 session/i,
    'date or time': /2026-12-08|15:00|3:00/,
    'what was searched': /panic|worry|utm_term|utm_content/i,
    'order, payment or session id': new RegExp(`${ORDER_ID}|${PAYMENT_ID}|${TEST_SIGNATURE}|${BOOKED_SESSION_ID}|razorpay`),
    person: /asha|menon|e2e\.test|9999999999/i,
  };
  expect(vendors.log.length).toBeGreaterThan(5);
  for (const r of vendors.log) {
    for (const [what, pattern] of Object.entries(SECRETS)) {
      expect(pattern.test(r.text), `${what} in ${r.host}${r.path}:\n${r.text}`).toBe(false);
    }
  }
  // The pages Google was told of, all of them.
  expect([...new Set(vendors.pageViews().map((r) => r.params.page_path))].sort())
    .toEqual(['/', '/book', '/book-malayali-psychologists', '/profile', '/topic']);
});
