// Journey 4: request a refund and see it listed. A client asks for her money back
// by cancelling 24 hours or more before the session: koott-b cancels it and
// refunds automatically (clientController.cancelSession). So (story 5.2): Refunds
// (two so far) → the 17 Dec session → Reschedule or cancel → the change sheet →
// Cancel this session → Yes, cancel → the refund is now at the top of Refunds, and
// its details open.
//
// Thu 17 Dec, 6:00 PM IST is nine days after the fixtures' "now". The fixtures' session
// belongs to a pack; this journey makes it a single one, because one session of a pack is
// refunded only once staff say so (story 5.8; the second test).

import { expect, test } from '@playwright/test';
import { SESSION_ID, SINGLE_UPCOMING } from '../support/mock/fixtures/client.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const CANCELLED_ID = 'c81f2a90-3333-4c2d-9e03-000000000002';

test('request a refund and see it listed', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL, signedIn: true });
  api.state.sessionChanges = { [CANCELLED_ID]: { package_id: null, package_group_id: null } };
  const card = (text) => page.getByRole('article').filter({ hasText: text });

  await test.step('Refunds lists the two earlier refunds', async () => {
    await page.goto('/profile/refunds');
    await expect(page.getByText('₹1,200').first()).toBeVisible();
    await expect(card('C81F2A90')).toHaveCount(0);
    await scanScreen(page, 'Refunds');
  });

  await test.step('My sessions lists the 17 Dec session; it opens', async () => {
    await page.goto('/profile/sessions');
    await expect(card('Thu, 17 Dec, 6:00 PM')).toBeVisible();
    await card('Thu, 17 Dec, 6:00 PM').getByRole('button', { name: /^Session with Meera Nair.*, details$/ }).click();
    await expect(page).toHaveURL(new RegExp(`/profile/sessions/${CANCELLED_ID}$`));
  });

  const sheet = page.getByRole('dialog');

  await test.step('Reschedule or cancel → Cancel this session: another time is offered first, then the refund rule', async () => {
    await page.getByRole('button', { name: 'Reschedule or cancel' }).click();
    await sheet.getByRole('button', { name: 'Cancel this session' }).click();
    await expect(sheet.getByRole('heading', { name: 'Would another time help?' })).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Pick another time' })).toBeVisible();
    await scanScreen(page, 'Cancel sheet · another time', { include: '[role="dialog"]' });
    await sheet.getByRole('button', { name: 'Cancel and get a refund' }).click();
    await expect(sheet.getByRole('heading', { name: 'Cancel this session?' })).toBeVisible();
    await expect(sheet).toContainText('cancelled at once and refunded automatically');
    await scanScreen(page, 'Cancel sheet', { include: '[role="dialog"]' });
  });

  await test.step('Yes, cancel: cancelled and refunded, one request', async () => {
    await expect(sheet).toContainText('If money left your account, it comes back in 5–7 working days.'); // lib/policy REFUND_RULE
    await sheet.getByRole('button', { name: 'Yes, cancel' }).click();
    await expect(sheet).toContainText('Your session is cancelled and ₹1,100 is refunded');
    const cancels = api.requests.filter((r) => r.method === 'PUT' && r.path === `/clients/sessions/${CANCELLED_ID}/cancel`);
    expect(cancels).toHaveLength(1);
    expect(cancels[0].body ?? null).toBeNull();
    await scanScreen(page, 'Cancel sheet · done', { include: '[role="dialog"]' });
    await sheet.getByRole('button', { name: 'Close' }).last().click();
    await expect(sheet).toBeHidden();
  });

  await test.step('Session details shows it cancelled; My sessions no longer lists it ahead', async () => {
    await expect(page.locator('[data-session-details] [data-session-chip]')).toHaveText('Cancelled');
    await expect(page.getByRole('button', { name: 'Reschedule or cancel' })).toHaveCount(0);
    await page.goto('/profile/sessions');
    await expect(card('Thu, 10 Dec, 6:00 PM')).toBeVisible();
    await expect(card('Thu, 17 Dec, 6:00 PM')).toHaveCount(0);
  });

  const newRefund = card('C81F2A90');

  await test.step('The new refund is listed, on its way, with the day it comes by', async () => {
    await page.goto('/profile/refunds');
    await expect(newRefund).toContainText('₹1,100');
    await expect(newRefund).toContainText('On its way');
    await expect(newRefund).toContainText('With you by Thu, 17 Dec');
    await expect(card('E4B5C628')).toContainText('₹1,200');
    await scanScreen(page, 'Refunds · with the new refund');
  });

  await test.step('Its details open', async () => {
    await newRefund.getByRole('button', { name: 'Details of the refund of ₹1,100' }).click();
    await expect(page).toHaveURL(/\/profile\/refunds\/f2b8c1d3-5555-4e4f-a005-000000000101/);
    await expect(page.getByText('₹1,100').first()).toBeVisible();
    // Story 3.9: the payment method (3.14) named, the estimate as an estimate, the booking id.
    await expect(page.getByRole('heading', { level: 1, name: '₹1,100 is on its way' })).toBeVisible();
    await expect(page.getByText('To your UPI account by Thu, 17 Dec')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Refund progress' }).getByText('Usually 5 to 7 working days')).toBeVisible();
    await expect(page.getByText('Paid by UPI')).toBeVisible();
    await expect(page.getByText('C81F2A90')).toBeVisible();
    await scanScreen(page, 'Refund details · new refund');
  });

  await test.step('Back returns to Refunds; the completed refund names its card', async () => {
    await page.getByRole('button', { name: 'Go back' }).click();
    await expect(page).toHaveURL(/\/profile\/refunds$/);
    await card('E4B5C628').getByRole('button', { name: 'Details of the refund of ₹1,200' }).click();
    await expect(page.getByRole('heading', { level: 1, name: '₹1,200 is back with you' })).toBeVisible();
    await expect(page.getByText('To your card account on Thu, 3 Dec')).toBeVisible();
    await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
    expect(api.requests.some((r) => r.path === '/clients/refunds')).toBe(true);
    await scanScreen(page, 'Refund details · completed');
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('one session of a pack: cancelled at once, and listed as being verified, without an amount', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL, signedIn: true });
  const sheet = page.getByRole('dialog');
  const rule = 'Once your cancellation is verified, your refund is made automatically.'; // lib/policy PACK_REFUND_RULE

  await page.goto(`/profile/sessions/${CANCELLED_ID}`);
  await page.getByRole('button', { name: 'Reschedule or cancel' }).click();
  await sheet.getByRole('button', { name: 'Cancel this session' }).click();
  // No refund is promised where koott-b has not said one comes by itself.
  await expect(sheet.getByRole('heading', { name: 'Would another time help?' })).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Cancel and get a refund' })).toHaveCount(0);
  await sheet.getByRole('button', { name: 'Cancel this session' }).click();
  await expect(sheet).toContainText(`Free cancellation up to 24 hours before your session. ${rule}`);
  await expect(sheet).toContainText(`It is cancelled now. ${rule}`);
  await scanScreen(page, 'Cancel sheet · pack', { include: '[role="dialog"]' });
  await sheet.getByRole('button', { name: 'Yes, cancel' }).click();
  await expect(sheet.getByRole('status')).toHaveText(`Your session is cancelled. ${rule}`);
  await expect(sheet).not.toContainText(/refunded|working days/);

  await page.goto('/profile/refunds');
  await expect(page.getByRole('article').filter({ hasText: 'E4B5C628' })).toBeVisible();
  const verifying = page.getByRole('article').filter({ hasText: 'C81F2A90' });
  await expect(verifying).toContainText('Under verification');
  await expect(verifying).toContainText(rule);
  await expect(verifying).not.toContainText('₹');
  await scanScreen(page, 'Refunds · being verified');
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
});

// Story 3.8: Payments on shared parts. What was paid, with its badge; a refund on its
// way shows the Active refunds banner, which opens Refunds; View Details opens the
// session the payment bought. Reached from Help (31 Dec).
test('Payments lists what was paid; the banner opens Refunds and View Details the session', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL, signedIn: true });
  const card = (text) => page.locator('[data-money-card]').filter({ hasText: text });

  await test.step('Account → Help and care team → Payments and refunds: three payments, newest first, each with its badge', async () => {
    await page.goto('/profile');
    await page.getByRole('link', { name: 'Help and care team' }).click();
    await expect(page).toHaveURL(/\/profile\/help$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Help and care team' })).toBeAttached();
    await expect(page.getByRole('link', { name: 'Chat with us' })).toHaveAttribute('href', /^https:\/\/wa\.me\//);
    await scanScreen(page, 'Help and care team');
    await page.getByRole('link', { name: 'Payments and refunds' }).click();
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

// Story 5.2: the sheet opens on the screen its menu is on, the URL staying; Change
// therapist reaches switch-therapist on the mock.
test('the ⋮ menus open the change sheet where they are; Change therapist switches', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL, signedIn: true });
  api.state.addedSessions = [SINGLE_UPCOMING];
  const sheet = page.getByRole('dialog');

  // Account's own ⋮ has no session in it since 31 Dec: each session's is on its card.
  const menuOf = (text) => page.getByRole('article').filter({ hasText: text }).getByRole('button', { name: 'Session options' });

  await test.step('My sessions → a card\'s ⋮ → Cancel booking: the sheet on My sessions, at cancelling', async () => {
    await page.goto('/profile/sessions');
    await menuOf('Thu, 10 Dec, 6:00 PM').click();
    await page.getByRole('menuitem', { name: 'Cancel booking' }).click();
    await expect(sheet.getByRole('heading', { name: 'Would another time help?' })).toBeVisible();
    await sheet.getByRole('button', { name: 'Cancel this session' }).click();
    await expect(sheet.getByRole('heading', { name: 'Cancel this session?' })).toBeVisible();
    await expect(sheet).toContainText('Meera Nair · Thu, 10 Dec 2026 · 6:00 pm');
    await expect(page).toHaveURL(/\/profile\/sessions$/);
    await scanScreen(page, 'My sessions · cancel sheet', { include: '[role="dialog"]' });
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    expect(api.requests.some((r) => r.path.endsWith('/cancel'))).toBe(false);
  });

  await test.step('My sessions → the same ⋮ → Reschedule: the sheet on My sessions, at the time', async () => {
    await page.goto('/profile/sessions');
    await menuOf('Thu, 10 Dec, 6:00 PM').click();
    await expect(page.getByRole('menu', { name: 'Session options' })).toBeVisible();
    await scanScreen(page, 'My sessions · menu');
    await page.getByRole('menuitem', { name: 'Reschedule' }).click();
    await expect(sheet.getByRole('heading', { name: 'Move to' })).toBeVisible();
    await expect(page).toHaveURL(/\/profile\/sessions$/);
    await scanScreen(page, 'My sessions · time sheet', { include: '[role="dialog"]' });
    await sheet.getByRole('button', { name: 'Close' }).click();
    await expect(sheet).toBeHidden();
  });

  await test.step('Change therapist on a single session: Joseph Kurian, free at the same time and no dearer → switch-therapist', async () => {
    await page.goto(`/profile/sessions/${SINGLE_UPCOMING.id}`);
    await page.getByRole('button', { name: 'Reschedule or cancel' }).click();
    await sheet.getByRole('button', { name: /^Change therapist/ }).click();
    await expect(sheet.getByRole('heading', { name: 'Change therapist' })).toBeVisible();
    await scanScreen(page, 'Change sheet · therapists', { include: '[role="dialog"]' });
    await expect(sheet.getByRole('tab', { name: 'Free at 6:00 PM' })).toHaveAttribute('aria-selected', 'true');
    await sheet.getByRole('button', { name: /^Joseph Kurian/ }).click();
    await expect(sheet.getByRole('heading', { name: 'Review and pay' })).toBeVisible();
    await scanScreen(page, 'Change sheet · review', { include: '[role="dialog"]' });
    await sheet.getByRole('button', { name: 'Confirm change' }).click();
    await expect(sheet.getByRole('heading', { name: 'Joseph is your therapist' })).toBeVisible();
    await sheet.getByRole('button', { name: 'View session' }).click();
    await expect(sheet).toBeHidden();
    const sw = api.requests.filter((r) => r.method === 'POST' && r.path === `/clients/sessions/${SINGLE_UPCOMING.id}/switch-therapist`);
    expect(sw.map((r) => r.body)).toEqual([{ psychologist_id: 'a3f1c2d4-1111-4a6b-9c01-000000000006', new_date: '2026-12-12', new_time: '18:00:00' }]);
  });

  await test.step('A pack session\'s switch goes to the team, with today\'s reason', async () => {
    await page.goto(`/profile/sessions/${SESSION_ID}`);
    await page.getByRole('button', { name: 'Reschedule or cancel' }).click();
    await sheet.getByRole('button', { name: /^Change therapist/ }).click();
    await expect(sheet).toContainText('This session is part of a package with your therapist, so our team needs to arrange the switch.');
    await expect(sheet.getByRole('button', { name: 'Send a request to our team' })).toBeVisible();
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
});
