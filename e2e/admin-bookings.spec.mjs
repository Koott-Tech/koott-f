// Admin Bookings (redesign S3.1): book → reschedule → mark complete → Undo,
// then a no-show on another booking and its Undo. No backend: see
// e2e/support/mockBackend.mjs.
import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { mockBackend, signIn, ymd } from './support/mockBackend.mjs';

// The admin's "What's new" intro (seen once per version) covers the page; mark it seen,
// as staff-therapist-form.journey does.
const WHATS_NEW_VERSION = fs.readFileSync(new URL('../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
const longLabel = (d) =>
  d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); // "December 10, 2026"

/** Pick a day in a DateField (BoardUI DatePicker) named `label` inside `scope`. */
async function pickDate(page, scope, label, date) {
  await scope.getByRole('group', { name: label }).getByRole('button').click();
  const calendar = page.getByRole('dialog', { name: label });
  await expect(calendar).toBeVisible();
  const today = new Date();
  const months = (date.getFullYear() - today.getFullYear()) * 12 + date.getMonth() - today.getMonth();
  for (let i = 0; i < months; i += 1) await calendar.getByRole('button', { name: 'Next' }).click();
  await calendar.getByRole('button', { name: new RegExp(longLabel(date)) }).click();
  await calendar.getByRole('button', { name: 'Apply' }).click();
  await expect(calendar).toBeHidden();
}

test('book → reschedule → mark complete → Undo; no-show → Undo', async ({ page }) => {
  const today = new Date();
  const api = await mockBackend(page, { today });
  await signIn(page);
  await page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);

  await page.goto('/admin/bookings');
  const table = page.getByRole('grid', { name: 'Bookings' }).or(page.getByRole('table', { name: 'Bookings' }));
  await expect(table.getByText('Kiran Das')).toBeVisible();

  /* ---------------------------------------------------------------- book */
  await page.getByRole('button', { name: 'New booking' }).click();
  const form = page.getByRole('dialog', { name: 'New booking' });
  await expect(form).toBeVisible();

  await form.getByRole('combobox', { name: 'Client' }).fill('Asha');
  await page.getByRole('option', { name: /Asha Menon/ }).click();
  await form.getByRole('combobox', { name: 'Therapist' }).fill('Ravi');
  await page.getByRole('option', { name: /Ravi Rao/ }).click();
  // The amount is prefilled from the therapist's session price.
  await expect(form.getByRole('textbox', { name: 'Amount (₹)' }).or(form.getByRole('spinbutton', { name: 'Amount (₹)' }))).toHaveValue('1500');

  const bookDay = addDays(today, 2);
  await pickDate(page, form, 'Session date', bookDay);
  await form.getByRole('button', { name: '10:00 AM' }).click();
  await form.locator('input[type="file"]').setInputFiles({ name: 'receipt.png', mimeType: 'image/png', buffer: PNG });
  await expect(form.getByText('receipt.png')).toBeVisible();
  // The first try fails; the retry is the same submit (story 12.1: one request_key).
  api.state.failNextManual = true;
  await form.getByRole('button', { name: 'Create booking' }).click();
  await expect(form.getByRole('alert').filter({ hasText: 'Something went wrong. Please try again.' })).toBeVisible();
  await form.getByRole('button', { name: 'Create booking' }).click();

  await expect(form).toBeHidden();
  await expect(page.getByText('Booking created.')).toBeVisible();
  const [failed, created] = api.find('POST', '/admin/bookings/manual');
  expect(created.body.request_key).toMatch(/^[A-Za-z0-9._:-]{8,128}$/);
  expect(failed.body.request_key).toBe(created.body.request_key);
  expect(created.body).toMatchObject({
    client_id: 'c1',
    psychologist_id: 'p1',
    session_type: 'individual',
    scheduled_date: ymd(bookDay),
    scheduled_time: '10:00',
    amount: 1500,
    payment_method: 'upi',
    receipt_url: '/api/files/manual-bookings/0b7e1a00-0005-4c1d-9a00-000000000005.png',
  });
  await expect(table.getByText('Asha Menon')).toBeVisible();

  /* ---------------------------------------------------------- reschedule */
  // The row opens the booking; the client's name itself opens the client drawer.
  await table.getByText('asha@e2e.test').click();
  const drawer = page.getByRole('dialog', { name: 'Asha Menon' });
  await expect(drawer).toBeVisible();
  await drawer.getByRole('button', { name: 'Reschedule' }).click();

  const reschedule = page.getByRole('dialog', { name: 'Reschedule' });
  await expect(reschedule).toBeVisible();
  // The booking drawer stays open underneath; the form opens over it.
  await expect(drawer).toBeAttached();
  const newDay = addDays(today, 3);
  await pickDate(page, reschedule, 'New date', newDay);
  await reschedule.getByRole('button', { name: '3:00 PM' }).click();
  await reschedule.getByRole('button', { name: 'Reschedule' }).click();
  await expect(reschedule).toBeHidden();
  await expect(page.getByText('Asha Menon: rescheduled')).toBeVisible();
  const [moved] = api.find('PUT', '/admin/sessions/s-new');
  expect(moved.body).toMatchObject({ scheduled_date: ymd(newDay), scheduled_time: '15:00:00', status: 'rescheduled', status_was: 'booked' });
  // Focus is back in the booking drawer.
  await expect(drawer).toBeVisible();
  await expect.poll(() => page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))).toBe(true);

  /* ------------------------------------------------- mark complete + Undo */
  await drawer.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('dialog', { name: 'More actions' }).getByRole('button', { name: 'Mark complete' }).click();
  const complete = page.getByRole('dialog', { name: 'Mark complete' });
  await expect(complete).toBeVisible();
  await complete.getByRole('textbox', { name: 'Message to Operations' }).fill('All good.');
  await complete.getByRole('button', { name: 'Complete session' }).click();
  await expect(complete).toBeHidden();

  const [done] = api.find('POST', '/admin/sessions/s-new/complete');
  expect(done.body).toMatchObject({ completion_date: expect.any(String), report: '--- Message to Operations ---\nAll good.' });
  const completedToast = page.getByText('Asha Menon: completed');
  await expect(completedToast).toBeVisible();
  await expect(drawer.getByText('Completed').first()).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('Undone')).toBeVisible();
  const [undoComplete] = api.find('POST', '/admin/sessions/s-new/revert');
  expect(undoComplete.body).toEqual({ field: 'status', to: 'rescheduled' });
  expect(api.state.sessions.find((s) => s.id === 's-new').status).toBe('rescheduled');
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  // Wait until the drawer is really gone before touching the table: its exit
  // animation has ended and it has left the page (while closing, its overlay
  // takes the next click), and closing has stepped the URL back past
  // ?booking= (that history step re-renders the page and can shut a menu
  // opened in the meantime).
  await expect(drawer).toHaveCount(0);
  await expect(page.locator('[data-exiting]')).toHaveCount(0);
  await expect(page).not.toHaveURL(/[?&]booking=/);

  /* ------------------------------------------- no-show on another + Undo */
  const rowMenu = page.getByRole('dialog', { name: 'More actions for Kiran Das' });
  // Open the row's ⋮ menu; if a late re-render shut it, open it again.
  await expect(async () => {
    if (!(await rowMenu.isVisible())) await page.getByRole('button', { name: 'More actions for Kiran Das' }).click();
    await expect(rowMenu).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  await rowMenu.getByRole('button', { name: 'No-show: client didn’t join' }).click();
  await expect(page.getByText('Kiran Das: client no-show')).toBeVisible();
  const [noShow] = api.find('PUT', '/admin/sessions/s-other/no-show');
  expect(noShow.body).toEqual({ no_show_by: 'client' });
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('Undone').first()).toBeVisible();
  const [undoNoShow] = api.find('POST', '/admin/sessions/s-other/revert');
  expect(undoNoShow.body).toEqual({ field: 'status', to: 'booked' });
  expect(api.state.sessions.find((s) => s.id === 's-other').status).toBe('booked');
});
