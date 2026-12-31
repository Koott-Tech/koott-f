// Story 5.1: a read that fails is never shown as "nothing here". koott-b answers 500
// to /clients/packages, /clients/receipts and /clients/sessions (Reports'
// ?status=completed read, and Account's own), and each page shows StateBlock's error
// block (Try again, Chat with us), never its empty one. Try again, once koott-b is
// back, reads again and shows the page. Then the empty states, from empty answers.
//
// lib/api retries a failed GET twice (1 s, then 2 s) before it gives up, so each error
// block takes about 3 s to show.

import { expect, test } from '@playwright/test';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';
import { clientPackages, clientReceipts, clientSessions, serverError } from '../support/mock/fixtures/client.mjs';

const ERROR = "We couldn't load this. Try again, or chat with us.";

test('a failed read shows the error block, never the empty one; Try again reads again', async ({ page, baseURL }) => {
  let broken = true;
  const { api } = await startJourney(page, {
    baseURL,
    signedIn: true,
    overrides: {
      'GET /clients/packages': (ctx) => (broken ? serverError(ctx) : clientPackages()),
      'GET /clients/receipts': (ctx) => (broken ? serverError(ctx) : clientReceipts()),
      'GET /clients/sessions': (ctx) => (broken ? serverError(ctx) : clientSessions(ctx.state, ctx.query)),
    },
  });
  const errorBlock = page.locator('[data-state="error"]');
  const emptyBlock = page.locator('[data-state="empty"]');

  for (const [path, heading, empty, name] of [
    ['/profile/packages', 'My Packages', 'No packages purchased yet', 'Packages · error'],
    ['/profile/receipts', 'Payment Receipts', 'No receipts found', 'Receipts · error'],
    ['/profile/reports', 'Reports and prescription', 'No reports available', 'Reports · error'],
  ]) {
    await test.step(`${heading}: the error block`, async () => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
      await expect(errorBlock).toContainText(ERROR);
      await expect(errorBlock.getByRole('button', { name: 'Try again' })).toBeVisible();
      await expect(errorBlock.getByRole('link', { name: 'Chat with us' })).toBeVisible();
      await expect(emptyBlock).toHaveCount(0);
      await expect(page.getByText(empty)).toHaveCount(0);
      await scanScreen(page, name);
    });
  }

  await test.step('Account: the sessions read fails, so one error block, not "Nothing booked yet"', async () => {
    await page.goto('/profile');
    await expect(errorBlock).toContainText(ERROR);
    await expect(page.getByText('Nothing booked yet')).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Next session' })).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1, name: 'Asha Menon' })).toBeVisible();
    await scanScreen(page, 'Account · error');
  });

  await test.step('koott-b is back: Try again reads again and shows the page', async () => {
    broken = false;
    await errorBlock.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('region', { name: 'Next session' })).toContainText('With Meera');
    await expect(errorBlock).toHaveCount(0);
    await page.goto('/profile/packages');
    await expect(page.getByRole('article').first()).toContainText('Meera Nair');
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('nothing yet: the empty states in today\'s words', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, {
    baseURL,
    signedIn: true,
    overrides: {
      'GET /clients/packages': () => ({ clientPackages: [] }),
      'GET /clients/receipts': () => [],
      'GET /clients/sessions': (ctx) => (ctx.query.status === 'completed' ? { sessions: [], pagination: { total: 0 } } : clientSessions(ctx.state, ctx.query)),
    },
  });
  const emptyBlock = page.locator('[data-state="empty"]');

  for (const [path, title, text, name] of [
    ['/profile/packages', 'No packages purchased yet', 'You can browse therapists and purchase packages from the therapist list.', 'Packages · empty'],
    ['/profile/receipts', 'No receipts found', 'Receipts will appear here after you complete a paid session.', 'Receipts · empty'],
    ['/profile/reports', 'No reports available', 'Session reports will appear here after sessions are completed.', 'Reports · empty'],
  ]) {
    await test.step(title, async () => {
      await page.goto(path);
      await expect(emptyBlock).toContainText(title);
      await expect(emptyBlock).toContainText(text);
      await expect(page.locator('[data-state="error"]')).toHaveCount(0);
      await scanScreen(page, name);
    });
  }

  await test.step('Packages\' Browse Therapists opens the listing', async () => {
    await page.goto('/profile/packages');
    await page.getByRole('link', { name: 'Browse Therapists' }).click();
    await expect(page).toHaveURL(/\/book-malayali-psychologists$/);
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});
