// Journey 3: reschedule a session (EXPERIENCE.md › Key flows, Flow 2), on today's
// screens: My sessions → the session → "Reschedule or cancel" (the sessions page
// at /dashboard) → Manage your session → Change Date & Time → a new day and time.
// The mock moves the session, and every screen after shows the new time.
//
// Thu 10 Dec, 6:00 PM IST is 56 hours after the fixtures' "now", so the client may
// move it herself (24-hour rule).

import { expect, test } from '@playwright/test';
import { SESSION_ID } from '../support/mock/fixtures/client.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

test('reschedule a session', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL, signedIn: true });
  const card = (text) => page.getByRole('article').filter({ hasText: text });

  await test.step('My sessions lists the upcoming session', async () => {
    await page.goto('/profile/sessions');
    await expect(page.getByRole('heading', { name: 'My sessions', level: 1 })).toBeVisible();
    await expect(card('Thu 10 Dec, 6:00 PM')).toBeVisible();
    await scanScreen(page, 'My sessions');
  });

  await test.step('View Details opens the session', async () => {
    await card('Thu 10 Dec, 6:00 PM').getByRole('button', { name: 'View Details' }).click();
    await expect(page).toHaveURL(new RegExp(`/profile/sessions/${SESSION_ID}`));
    await expect(page.getByRole('button', { name: 'Reschedule or cancel' })).toBeVisible();
    await scanScreen(page, 'Session details');
  });

  await test.step('Reschedule or cancel opens the sessions page', async () => {
    await page.getByRole('button', { name: 'Reschedule or cancel' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Your sessions', level: 1 })).toBeVisible();
    await expect(card('Thu, 10 Dec 2026')).toBeVisible();
    await scanScreen(page, 'Your sessions (/dashboard)');
  });

  const picker = page.locator('div.fixed.inset-0').filter({ has: page.getByRole('heading', { name: 'Reschedule Session' }) });

  await test.step('Manage your session → Change Date & Time opens the picker', async () => {
    await card('Thu, 10 Dec 2026').getByRole('button', { name: 'Manage your session' }).click();
    await expect(page.getByRole('menu', { name: 'Manage your session' })).toBeVisible();
    await scanScreen(page, 'Your sessions · manage menu');
    await page.getByRole('menuitem', { name: /Change Date & Time/ }).click();
    await expect(picker.getByText('December 2026')).toBeVisible();
    await scanScreen(page, 'Reschedule picker');
  });

  await test.step('Choose Fri 11 Dec, 7:30 PM and confirm', async () => {
    await picker.getByText('11', { exact: true }).click();
    await expect(picker.getByText('Dec 11', { exact: true })).toBeVisible();
    await picker.getByRole('button', { name: '7:30 PM' }).click();
    await picker.getByRole('button', { name: 'Reschedule Session' }).click();
    await expect(picker).toBeHidden();
    const put = api.requests.find((r) => r.method === 'PUT' && r.path === `/clients/sessions/${SESSION_ID}/reschedule`);
    expect(put?.body).toMatchObject({ new_date: '2026-12-11', new_time: '19:30:00' });
  });

  await test.step('The session shows its new time', async () => {
    await expect(card('Fri, 11 Dec 2026')).toContainText('7:30 PM');
    await expect(card('Thu, 10 Dec 2026')).toHaveCount(0);
    await page.goto(`/profile/sessions/${SESSION_ID}`);
    await expect(page.getByText(/11 Dec/).first()).toBeVisible();
    await expect(page.getByText(/7:30\s*PM/).first()).toBeVisible();
    await scanScreen(page, 'Session details · moved');
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});
