// The browser's half: a kept page opened with a query still has it. The address bar, what the page
// reads from it, a move inside the app, Back; and React finds nothing that differs from the
// server's page. The pages' own journeys are in e2e/journeys.

import { expect, test } from '@playwright/test';
import { startJourney } from '../journeys/support/journey.mjs';

const cards = (page) => page.locator('[data-therapist-grid] [data-therapist-card]');
const opened = (page) => { const u = new URL(page.url()); return u.pathname + u.search; };

/** Everything the console calls an error, but a call the mock refuses or a host the test closes. */
function errorsOf(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(m.text()); });
  return errors;
}

for (const address of [
  '/login?next=%2Fprofile%2Fsessions', '/book-malayali-psychologists?q=Meera', '/plans-pricing?utm_source=ad&gclid=abc', '/faq?utm_source=ad',
  '/payment/failure?razorpay_order_id=order_x', '/?hero=sky&utm_campaign=c', '/nobody-has-this?code=x', '/conditions/anxiety?from=home', '/blog?topic=ocd',
]) {
  test(`${address}: keeps its query, and hydrates without an error`, async ({ page, baseURL }) => {
    const errors = errorsOf(page);
    await startJourney(page, { baseURL });
    await page.goto(address);
    await page.waitForLoadState('networkidle');
    expect(opened(page)).toBe(address);
    expect(errors).toEqual([]);
  });
}

test('the search in the address is used, a move inside the app keeps it, and Back returns to it', async ({ page, baseURL }) => {
  const errors = errorsOf(page);
  await startJourney(page, { baseURL });
  await page.goto('/book-malayali-psychologists?q=Meera');
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page)).toContainText('Meera Nair');

  // The app's own router, as a link would.
  const answers = [];
  page.on('response', (r) => { if (r.request().headers().rsc) answers.push(r); });
  await page.evaluate(() => window.next.router.push('/login?next=%2Fprofile%2Fsessions'));
  await expect(page).toHaveURL('/login?next=%2Fprofile%2Fsessions');
  await expect(page.getByRole('textbox', { name: /WhatsApp number/ })).toBeVisible();
  const data = answers.find((r) => new URL(r.url()).pathname === '/login');
  expect(data.status()).toBe(200);

  await page.evaluate(() => window.next.router.replace('/faq?utm_source=ad'));
  await expect(page).toHaveURL('/faq?utm_source=ad');
  await page.goBack();
  await expect(page).toHaveURL('/book-malayali-psychologists?q=Meera');
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page)).toContainText('Meera Nair');
  expect(errors).toEqual([]);
});
