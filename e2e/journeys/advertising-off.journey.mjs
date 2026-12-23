// Story 6.1, requirement 4: with no advertising ids set (this build, and the default
// everywhere), a visitor who accepted every cookie books and pays, and nothing of
// Google's or Meta's is loaded, asked for or allowed by the security policy. The same
// visit with the platforms on is e2e/conversions/.

import { expect, test } from '@playwright/test';
import { FIXED_NOW_MS } from '../support/mock/clock.mjs';
import { THERAPIST_SLUG } from '../support/mock/fixtures/therapists.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const VENDOR = /googletagmanager|google-analytics|googleadservices|googlesyndication|doubleclick|google\.com|google\.co\.in|facebook/;

test('no ids set: every cookie accepted, booked and paid, and Google and Meta are never contacted', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL, signedIn: true });
  await page.addInitScript((at) => {
    localStorage.setItem('koott_consent', JSON.stringify({ analytics: true, advertising: true, version: 'v2', at }));
  }, FIXED_NOW_MS);

  await test.step('the pages: no script, no connection hint, and no host of theirs in the policy', async () => {
    for (const path of ['/', '/anxiety-treatment', `/book/${THERAPIST_SLUG}`]) {
      const res = await page.goto(path);
      const policy = res.headers()['content-security-policy-report-only'];
      expect(policy).toMatch(/checkout\.razorpay\.com/);
      expect(policy).not.toMatch(VENDOR);
      expect(await page.locator('script[src*="google"], script[src*="facebook"], link[href*="google"], link[href*="facebook.net"]').count(), path).toBe(0);
    }
  });

  await test.step('book and pay', async () => {
    await page.getByRole('button', { name: 'Individual therapy' }).click();
    await page.getByRole('tab', { name: 'Single' }).click();
    await page.getByRole('button', { name: /^1 session\b.*₹1,500/ }).click();
    await page.getByRole('group', { name: 'Free start times' }).getByRole('button', { name: '3:00 PM' }).click();
    await page.getByRole('tab', { name: 'Online' }).click();
    await page.getByRole('button', { name: 'Video call' }).click();
    await expect(page.getByRole('heading', { name: 'Booking for' })).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Pay ₹1,500' }).click();
    await expect(page.getByText('Session booked', { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/profile\/sessions\//);
  });

  expect(api.blocked.filter((url) => VENDOR.test(url))).toEqual([]);
  // Nothing to count for: koott-b is not asked about the payment again.
  expect(api.requests.filter((r) => r.path.startsWith('/payment/booking-status/'))).toEqual([]);
  expect((await page.context().cookies()).map((c) => c.name).filter((n) => /^(_ga|_gcl_|_fb)/.test(n))).toEqual([]);
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});
