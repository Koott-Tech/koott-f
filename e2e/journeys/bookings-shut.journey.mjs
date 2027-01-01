// What people see while koott-b takes no change (parallel AWS story 2.3): on the night of
// the move, and whenever somebody shuts "the bookings door" (koott-b utils/switchDoors.js).
// Pages can be read; every change is answered 503 NOT_SAVED with koott-f's own words for a
// 503, before any money is asked for. A password signs in and out; a phone code, Google, a
// new account and a new password do not, because they can write an account.
//
// No axe scan here: the screens are those of the other journeys, with one message.

import { expect, test } from '@playwright/test';
import { isMockApi } from '../support/mock/hosts.mjs';
import { LOGIN_PHONE, STAFF_LOGIN } from '../support/mock/fixtures/auth.mjs';
import { MOCK_ORIGIN } from '../support/mock/api.mjs';
import { E2E_REVALIDATE_SECRET } from '../support/mock/env.mjs';
import { THERAPIST_SLUG } from '../support/mock/fixtures/therapists.mjs';
import { button, toReview } from './support/assessments.mjs';
import { expectReview, expectTicket, pickKind, pickPlan, pickTime } from './support/book.mjs';
import { startJourney } from './support/journey.mjs';

/** koott-b's answer, word for word (switchDoors.js REFUSAL). */
const REFUSED = { success: false, message: 'Service temporarily unavailable. Please try again later.', code: 'NOT_SAVED' };
/** The POSTs that pass all the same (switchDoors.js PASSES). */
const PASSES = new Set([
  '/auth/login', '/auth/logout', '/coupons/validate', '/payment/verify-signature', '/pages/score',
  '/psychologists/private-notes/verify', '/internal/listing-changed', '/analytics/events', '/analytics/consent', '/analytics/identify',
]);
const CARE = 'Care Pack (e2e)';

/** In front of the mock: `door.shut` refuses each change; `door.refused` lists them. `shutAfter` shuts it once that call was answered. */
async function doorOf(target, { shut = true, shutAfter } = {}) {
  const door = { shut, refused: [] };
  await target.route((url) => isMockApi(url.href), async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace(/^\/api/, '');
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method()) || PASSES.has(path)) return route.fallback();
    if (!door.shut) {
      if (path === shutAfter) door.shut = true;
      return route.fallback();
    }
    door.refused.push(path);
    const origin = await req.headerValue('origin');
    return route.fulfill({
      status: 503,
      contentType: 'application/json',
      headers: origin ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true', Vary: 'Origin' } : {},
      body: JSON.stringify(REFUSED),
    });
  });
  return door;
}

const sheetOf = (page) => page.getByRole('dialog', { name: 'Sign in to Koott' });
const words = (page) => page.getByText(REFUSED.message).first();

/** Signed in, from the profile's Book now to Review and pay. */
async function toReviewAndPay(page) {
  await page.goto(`/service-page/${THERAPIST_SLUG}`);
  await page.getByRole('button', { name: 'Book now' }).click();
  await pickKind(page);
  await pickTime(page);
  await pickPlan(page);
  await expectReview(page);
}

/** The two made-up plans, on Pricing and in the browser's mock (as plan.journey does). */
async function toPlanCheckout(page, request, api) {
  api.state.switches.buyablePlans = true;
  expect((await request.put(`${MOCK_ORIGIN}/__switch`, { data: { buyablePlans: true } })).ok()).toBe(true);
  expect((await request.post('/api/revalidate', { headers: { 'x-revalidate-secret': E2E_REVALIDATE_SECRET }, data: { tags: ['plans'] } })).status()).toBe(200);
  await expect.poll(async () => (await (await request.get('/plans-pricing')).text()).includes(CARE), { timeout: 30_000 }).toBe(true);
  await page.goto('/plans-pricing');
  await page.locator('[data-plan-card]').filter({ has: page.getByRole('heading', { level: 2, name: CARE, exact: true }) }).getByRole('button', { name: 'Buy Now' }).click();
  return page.getByRole('dialog', { name: CARE });
}

test('bookings shut: a session is not ordered, and no money is asked for', async ({ page, baseURL }) => {
  const { checkout } = await startJourney(page, { baseURL, signedIn: true, pack: false });
  const door = await doorOf(page);
  await toReviewAndPay(page);
  // The time is not held either: Review promises nothing, and the client can still try.
  await expect.poll(() => door.refused).toContain('/payment/hold-slot');
  await expect(page.locator('[data-held]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Agree & pay ₹1,500' }).click();
  await expect(words(page)).toBeVisible();
  expect(door.refused).toContain('/payment/create-order');
  expect(await checkout.opened()).toHaveLength(0);

  await test.step('once open, the same button books', async () => {
    door.shut = false;
    await page.getByRole('button', { name: /^(Agree & pay ₹1,500|Try again)$/ }).first().click();
    await expect.poll(() => checkout.opened()).toHaveLength(1);
    await expectTicket(page);
  });
});

test('bookings shut while Razorpay is open: the paid client is told that it is being confirmed, never that it failed', async ({ page, baseURL }) => {
  const { checkout } = await startJourney(page, { baseURL, signedIn: true, pack: false });
  const door = await doorOf(page, { shut: false, shutAfter: '/payment/create-order' });
  await toReviewAndPay(page);
  await page.getByRole('button', { name: 'Agree & pay ₹1,500' }).click();
  await expect.poll(() => checkout.opened()).toHaveLength(1);
  await expect.poll(() => door.refused).toContain('/payment/success');
  // For a moment both Booking and the result page it hands over to are drawn, saying the same.
  await expect(page.locator('[data-booking-state="confirming"]').first()).toContainText('Keep this page open');
  await page.clock.runFor(5 * 60 * 1000);
  await expect(page.getByRole('heading', { name: 'Your bank is taking a while' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/didn’t go through|try that once more/)).toHaveCount(0);
});

test('bookings shut: a plan is not ordered; paid just before, it says that the plan is being added', async ({ page, request, baseURL }) => {
  const { api, checkout } = await startJourney(page, { baseURL, signedIn: true });
  const door = await doorOf(page, { shutAfter: '/payment/create-order' });
  const sheet = await toPlanCheckout(page, request, api);
  await sheet.getByRole('button', { name: 'Pay ₹4,500' }).click();
  await expect(words(page)).toBeVisible();
  expect(await checkout.opened()).toHaveLength(0);

  door.shut = false; // and shut again by the order itself
  await sheet.getByRole('button', { name: /^(Pay ₹4,500|Try again)$/ }).first().click();
  await expect.poll(() => door.refused).toContain('/payment/success');
  await expect(page.getByRole('heading', { name: 'Payment received' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('We are adding the plan to your account.')).toBeVisible();
});

test('bookings shut: an assessment is not sent, says so, and keeps the answers', async ({ page, baseURL }) => {
  await startJourney(page, { baseURL });
  const door = await doorOf(page);
  await toReview(page, 'big-five');
  await button(page, 'Submit').click();
  await expect(words(page)).toBeVisible();
  expect(door.refused.some((p) => p.startsWith('/assessment-reports/'))).toBe(true);
  await expect(page.getByRole('heading', { name: 'Review your answers' })).toBeVisible();
});

test('bookings shut: no phone code and no new password, but email and password sign in', async ({ page, baseURL }) => {
  await startJourney(page, { baseURL });
  const door = await doorOf(page);
  const sheet = sheetOf(page);
  const openEmail = async () => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await sheet.getByRole('button', { name: 'Try another way' }).click();
    await sheet.getByRole('button', { name: 'Try another way' }).click();
  };

  await test.step('a phone code is refused', async () => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await sheet.getByRole('textbox', { name: /WhatsApp number/ }).fill(LOGIN_PHONE);
    await sheet.getByRole('button', { name: 'Continue' }).click();
    await expect(words(page)).toBeVisible();
    await expect(sheet.getByRole('heading', { name: 'Enter verification code' })).toHaveCount(0);
  });

  await test.step('a new password is refused', async () => {
    await openEmail();
    await page.getByRole('button', { name: 'Forgot password?' }).click();
    await page.getByPlaceholder('Email address', { exact: true }).fill(STAFF_LOGIN.email);
    await page.getByRole('button', { name: 'Send OTP' }).click();
    await expect(words(page)).toBeVisible();
    expect(door.refused).toContain('/auth/forgot-password');
  });

  await test.step('email and password sign in', async () => {
    await openEmail();
    await page.getByPlaceholder('Email', { exact: true }).fill(STAFF_LOGIN.email);
    await page.getByPlaceholder('Password', { exact: true }).fill(STAFF_LOGIN.password);
    const answered = page.waitForResponse((r) => r.url().endsWith('/api/auth/login'));
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    expect((await answered).status()).toBe(200);
    await expect(page).toHaveURL((u) => u.pathname !== '/', { timeout: 30_000 });
    expect(door.refused.filter((p) => p === '/auth/login')).toEqual([]);
  });
});

test('bookings shut: a signed-in client signs out', async ({ page, baseURL }) => {
  await startJourney(page, { baseURL, signedIn: true });
  const door = await doorOf(page);
  await page.goto('/profile');
  const answered = page.waitForResponse((r) => r.url().endsWith('/api/auth/logout'));
  await page.getByRole('button', { name: 'Account options' }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  expect((await answered).status()).toBe(200);
  await expect(page.getByRole('button', { name: 'Log in', exact: true }).first()).toBeVisible();
  expect(door.refused).not.toContain('/auth/logout');
});

test('bookings shut: Google signs nobody in and says so', async ({ page, context, baseURL }) => {
  await startJourney(context, { baseURL });
  const door = await doorOf(context);
  await page.goto('/dev/google-sign-in?from=journey');
  await expect(page.getByRole('status')).toHaveText('Not signed in');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect.poll(() => door.refused, { timeout: 30_000 }).toContain('/auth/google-login');
  await expect(page.locator('main').getByRole('alert')).toHaveText(REFUSED.message);
  await expect(page.getByRole('status')).toHaveText('Not signed in');
  expect((await context.cookies()).some((c) => c.name === 'koott_session')).toBe(false);
});
