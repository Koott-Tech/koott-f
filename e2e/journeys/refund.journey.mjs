// Journey 4: request a refund and see it listed. A client asks for her money back
// by cancelling 24 hours or more before the session: koott-b cancels it and
// refunds automatically (clientController.cancelSession). So: Refunds (two so
// far) → the sessions page → Manage your session → Cancel this session → Yes,
// cancel → the refund is now at the top of Refunds, and its details open.
//
// Thu 17 Dec, 6:00 PM IST is nine days after the fixtures' "now".

import { expect, test } from '@playwright/test';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const CANCELLED_ID = 'c81f2a90-3333-4c2d-9e03-000000000002';

test('request a refund and see it listed', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL, signedIn: true });
  const card = (text) => page.getByRole('article').filter({ hasText: text });

  await test.step('Refunds lists the two earlier refunds', async () => {
    await page.goto('/profile/refunds');
    await expect(page.getByText('₹1,200').first()).toBeVisible();
    await expect(card('C81F2A90')).toHaveCount(0);
    await scanScreen(page, 'Refunds');
  });

  await test.step('The sessions page lists the 17 Dec session', async () => {
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Your sessions', level: 1 })).toBeVisible();
    await expect(card('Thu, 17 Dec 2026')).toBeVisible();
  });

  const sheet = page.getByRole('dialog', { name: 'Update your session' });

  await test.step('Manage your session → Cancel this session explains the refund rule', async () => {
    await card('Thu, 17 Dec 2026').getByRole('button', { name: 'Manage your session' }).click();
    await page.getByRole('menu', { name: 'Manage your session' }).getByRole('button', { name: 'Cancel this session' }).click();
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText('cancelled at once and refunded automatically');
    await scanScreen(page, 'Cancel sheet', { include: '[role="dialog"]' });
  });

  await test.step('Cancel → Yes, cancel: cancelled and refunded', async () => {
    await sheet.getByRole('button', { name: 'Cancel this session' }).click();
    await expect(sheet).toContainText('If money left your account, it comes back in 5–7 working days.'); // lib/policy REFUND_RULE
    await sheet.getByRole('button', { name: 'Yes, cancel' }).click();
    await expect(sheet).toContainText('Your session is cancelled and ₹1,100 is refunded');
    expect(api.requests.some((r) => r.method === 'PUT' && r.path === `/clients/sessions/${CANCELLED_ID}/cancel`)).toBe(true);
    await scanScreen(page, 'Cancel sheet · done', { include: '[role="dialog"]' });
    await sheet.getByRole('button', { name: 'Close' }).last().click();
    await expect(sheet).toBeHidden();
  });

  await test.step('The cancelled session leaves the sessions page', async () => {
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Your sessions', level: 1 })).toBeVisible();
    await expect(card('Thu, 10 Dec 2026')).toBeVisible();
    await expect(card('Thu, 17 Dec 2026')).toHaveCount(0);
  });

  const newRefund = card('C81F2A90');

  await test.step('The new refund is listed, in progress', async () => {
    await page.goto('/profile/refunds');
    await expect(newRefund).toContainText('₹1,100');
    await expect(newRefund).toContainText('In progress');
    await expect(newRefund).toContainText('08 Dec 2026');
    await expect(card('E4B5C628')).toContainText('₹1,200');
    await scanScreen(page, 'Refunds · with the new refund');
  });

  await test.step('Its details open', async () => {
    await newRefund.getByRole('button', { name: 'View Details' }).click();
    await expect(page).toHaveURL(/\/profile\/refunds\/f2b8c1d3-5555-4e4f-a005-000000000101/);
    await expect(page.getByText('₹1,100').first()).toBeVisible();
    // Story 3.9: the pack's payment method (3.14) named, the estimate as an estimate, the IDs block.
    await expect(page.getByRole('heading', { level: 1, name: 'Refund on its way' })).toBeVisible();
    await expect(page.getByText('₹1,100 will reach your UPI account in 5 to 7 working days.')).toBeVisible();
    await expect(page.getByText('To your UPI account')).toBeVisible();
    await expect(page.getByText('Usually 5 to 7 working days')).toBeVisible();
    await expect(page.getByText('20 Nov 2026, 4:34 PM · UPI')).toBeVisible();
    await scanScreen(page, 'Refund details · new refund');
  });

  await test.step('Back returns to Refunds; the completed refund names its card', async () => {
    await page.getByRole('button', { name: 'Go back' }).click();
    await expect(page).toHaveURL(/\/profile\/refunds$/);
    await card('E4B5C628').getByRole('button', { name: 'View Details' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Refund completed' })).toBeVisible();
    await expect(page.getByText('₹1,200 was sent back to your card account on 03 Dec 2026.')).toBeVisible();
    await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
    expect(api.requests.some((r) => r.path === '/clients/refunds')).toBe(true);
    await scanScreen(page, 'Refund details · completed');
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

// Story 3.8: Payments on shared parts. What was paid, with its badge; a refund on its
// way shows the Active refunds banner, which opens Refunds; View Details opens the
// session the payment bought. Reached from Account's Payments row.
test('Payments lists what was paid; the banner opens Refunds and View Details the session', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL, signedIn: true });
  const card = (text) => page.locator('[data-money-card]').filter({ hasText: text });

  await test.step('Account → Payments: three payments, newest first, each with its badge', async () => {
    await page.goto('/profile');
    await page.getByRole('button', { name: 'Payments' }).click();
    await expect(page).toHaveURL(/\/profile\/payments$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Payments' })).toBeVisible();
    await expect(page.locator('[data-money-card]')).toHaveCount(3);
    await expect(page.locator('[data-money-card]').first()).toContainText('₹1,500');
    await expect(card('₹1,500')).toContainText('Refund in progress');
    await expect(card('₹1,200')).toContainText('Refunded');
    await expect(card('₹8,100')).toContainText('Paid');
    await expect(card('₹8,100')).toContainText('6 session pack · Meera Nair');
    await expect(card('₹8,100')).toContainText('20 Nov 2026, 4:34 PM'); // India time
    expect(api.requests.filter((r) => r.path === '/clients/payments')).toHaveLength(1);
    await scanScreen(page, 'Payments');
  });

  await test.step('The banner opens Refunds', async () => {
    await page.getByRole('button', { name: /Active refunds: 1/ }).click();
    await expect(page).toHaveURL(/\/profile\/refunds$/);
  });

  await test.step('View Details opens the session it paid for', async () => {
    await page.goto('/profile/payments');
    await card('₹8,100').getByRole('button', { name: 'View Details' }).click();
    await expect(page).toHaveURL(/\/profile\/sessions\/d93a4b17-3333-4c2d-9e03-000000000003$/);
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});
