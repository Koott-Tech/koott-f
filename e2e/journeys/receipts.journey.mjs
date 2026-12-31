// Flow 4 (story 5.1): get a receipt. Account → My sessions → the next session (a later
// session of the 6-session pack, so its invoice row points at the receipts list) →
// Receipts → Download Receipt (a PDF from GET /clients/receipts/:id/download) →
// "Downloaded" → Back, Back, Back to Account. Then the other sub-pages read on the
// mock backend: Packages, Reports (the report sheet, the feedback sheet, one at a
// time, and a sent rating), and Personal details (a save, with today's body).
//
// The phone viewport (390): the sub-pages' Back is the BackBar's.

import { expect, test } from '@playwright/test';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';
import { SESSION_ID, SINGLE_SESSION_ID } from '../support/mock/fixtures/client.mjs';

const RECEIPT_ID = 'r9a8b7c6-7777-4061-c007-000000000001';

test('get a receipt: Account → session → Receipts → download → Back to Account', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL, signedIn: true });

  await test.step('Account → My sessions → the next session', async () => {
    await page.goto('/profile');
    await page.getByRole('navigation', { name: 'Your account' }).getByRole('link', { name: 'My sessions' }).click();
    await expect(page).toHaveURL(/\/profile\/sessions$/);
    await page.getByRole('button', { name: /^Session with Meera Nair.*, details$/ }).first().click();
    await expect(page).toHaveURL(new RegExp(`/profile/sessions/${SESSION_ID}$`));
  });

  await test.step('Its invoice is with the pack\'s first booking: the row opens Receipts', async () => {
    const row = page.getByRole('button', { name: /^Invoice\s*With your pack’s first booking$/ });
    await expect(row).toBeVisible();
    await row.click();
    await expect(page).toHaveURL(/\/profile\/receipts$/);
  });

  const card = page.locator('[data-receipt-card]');

  await test.step('Receipts: one receipt, its number, India\'s day and time, the amount', async () => {
    await expect(page.getByRole('heading', { level: 1, name: 'Payment Receipts' })).toBeVisible();
    await expect(card).toHaveCount(1);
    await expect(card).toContainText('Session with Meera Nair');
    await expect(card).toContainText('Package of 6');
    await expect(card).toContainText('KT-2026-01842');
    await expect(card).toContainText('26 November 2026');
    await expect(card).toContainText(/06:00 (pm|PM)/);
    await expect(card).toContainText('₹8,100');
    await scanScreen(page, 'Receipts');
  });

  await test.step('Download Receipt saves the PDF and says "Downloaded"', async () => {
    const download = page.waitForEvent('download');
    await card.getByRole('button', { name: 'Download Receipt' }).click();
    expect((await download).suggestedFilename()).toBe('Receipt-KT-2026-01842.pdf');
    await expect(page.getByText('Downloaded', { exact: true })).toBeVisible();
    expect(api.state.receiptDownloads).toEqual([RECEIPT_ID]);
    await scanScreen(page, 'Receipts · downloaded');
  });

  await test.step('Back, Back, Back: the session, My sessions, Account', async () => {
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/profile/sessions/${SESSION_ID}$`));
    await page.getByRole('button', { name: 'Go back' }).click();
    await expect(page).toHaveURL(/\/profile\/sessions$/);
    await page.getByRole('button', { name: 'Go back' }).click();
    await expect(page).toHaveURL((u) => u.pathname === '/profile');
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('Packages, Reports and Personal details read and save on the mock backend', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL, signedIn: true });

  await test.step('Packages: the 6-session pack, India\'s purchase day', async () => {
    await page.goto('/profile/sessions');
    await page.getByRole('region', { name: 'Session pack' }).getByRole('button', { name: 'Book next' }).click();
    await expect(page).toHaveURL(/\/profile\/packages$/);
    await expect(page.getByRole('heading', { level: 1, name: 'My Packages' })).toBeVisible();
    const pack = page.getByRole('article').first();
    await expect(pack).toContainText('Meera Nair');
    await expect(pack).toContainText('20 Nov 2026');
    await expect(pack).toContainText('sessions remaining');
    await scanScreen(page, 'Packages');
  });

  // One row for each session: "Session summary", its day and the therapist's first name (31 Dec).
  const row = page.locator('[data-report-card]').filter({ hasText: 'Arjun' });

  await test.step('Reports: the completed sessions, newest first', async () => {
    await page.goto('/profile');
    await page.getByRole('link', { name: 'Reports and prescription' }).click();
    await expect(page).toHaveURL(/\/profile\/reports$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Reports and prescription' })).toBeVisible();
    await expect(row).toContainText('Session summary');
    await expect(row).toContainText('Wed, 14 Oct, from Arjun');
    expect(api.requests.some((r) => r.path === '/clients/sessions' && r.query?.status === 'completed')).toBe(true);
    await scanScreen(page, 'Reports');
  });

  await test.step('The full report opens in a sheet; Escape closes it', async () => {
    await row.click();
    const sheet = page.getByRole('dialog', { name: 'Complete Session Report' });
    // The day and time are India's, and the therapist's whole name is here.
    await expect(sheet).toContainText('Arjun Varma');
    await expect(sheet).toContainText('7:30 PM');
    await expect(sheet).toContainText('We talked about sleep and the week ahead');
    // The mock still sends the report, which is for other therapists: the page shows none of it.
    await expect(sheet).not.toContainText(/Session Report$|sleep diary/);
    await scanScreen(page, 'Reports · report sheet', { include: '[role="dialog"]' });
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
  });

  await test.step('Give Feedback: both needed; then sent, and the report says so', async () => {
    await row.click();
    await page.getByRole('dialog', { name: 'Complete Session Report' }).getByRole('button', { name: 'Give Feedback' }).click();
    const sheet = page.getByRole('dialog', { name: 'Session Feedback' });
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await sheet.getByRole('button', { name: 'Submit Feedback' }).click();
    await expect(sheet).toContainText('Please provide a rating');
    await expect(sheet).toContainText('Feedback is required');
    await scanScreen(page, 'Reports · feedback sheet', { include: '[role="dialog"]' });
    await sheet.getByRole('radio', { name: '5 stars' }).check({ force: true });
    await sheet.getByRole('textbox', { name: 'Session Feedback' }).fill('Thank you, it helped.');
    await sheet.getByRole('button', { name: 'Submit Feedback' }).click();
    await expect(sheet).toBeHidden();
    await row.click();
    const report = page.getByRole('dialog', { name: 'Complete Session Report' });
    await expect(report).toContainText('Feedback Submitted');
    await expect(report.getByRole('button', { name: 'Give Feedback' })).toHaveCount(0);
    const sent = api.requests.find((r) => r.method === 'POST' && r.path === `/clients/sessions/${SINGLE_SESSION_ID}/feedback`);
    expect(sent?.body).toEqual({ feedback: 'Thank you, it helped.', rating: 5 });
  });

  await test.step('Personal details: the fields shown, a save with only those, a toast', async () => {
    await page.goto('/profile');
    await page.getByRole('button', { name: 'Account options' }).click();
    await page.getByRole('menuitem', { name: 'Personal Details' }).click();
    await expect(page).toHaveURL(/\/profile\/profile$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Personal details' })).toBeVisible();
    const name = page.getByRole('textbox', { name: 'Name' });
    await expect(name).toHaveValue('Asha Menon');
    await expect(page.getByRole('textbox', { name: 'Email id' })).toHaveAttribute('readonly', '');
    await scanScreen(page, 'Personal details');
    await name.fill('');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Enter your name.')).toBeVisible();
    await expect(name).toBeFocused();
    await scanScreen(page, 'Personal details · required');
    await name.fill('Asha Menon K');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Profile saved successfully.')).toBeVisible();
    const put = api.requests.filter((r) => r.method === 'PUT' && r.path === '/clients/profile');
    expect(put).toHaveLength(1);
    // Only what the screen shows: what is kept elsewhere (a child's name and age) is never blanked.
    expect(Object.keys(put[0].body).filter((k) => k !== 'phone_number').sort()).toEqual(['first_name', 'last_name']);
    expect(put[0].body).toMatchObject({ first_name: 'Asha', last_name: 'Menon K' });
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});
