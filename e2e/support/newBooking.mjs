// Staff book a session by hand on the Bookings page (/admin/bookings, and the same page under
// /operations), against mockBackend. Used by admin-bookings.spec and the suite of two addresses.
import { expect } from '@playwright/test';
import { ymd } from './mockBackend.mjs';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

export const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
const longLabel = (d) =>
  d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); // "December 10, 2026"

/** Pick a day in a DateField (BoardUI DatePicker) named `label` inside `scope`. */
export async function pickDate(page, scope, label, date) {
  const button = scope.getByRole('group', { name: label }).getByRole('button');
  // Scrolled to first, as a person does: a scroll closes an open calendar, and Playwright's own
  // scroll comes in the same moment as its press.
  await button.scrollIntoViewIfNeeded();
  await button.click();
  const calendar = page.getByRole('dialog', { name: label });
  await expect(calendar).toBeVisible();
  const today = new Date();
  const months = (date.getFullYear() - today.getFullYear()) * 12 + date.getMonth() - today.getMonth();
  for (let i = 0; i < months; i += 1) await calendar.getByRole('button', { name: 'Next' }).click();
  await calendar.getByRole('button', { name: new RegExp(longLabel(date)) }).click();
  await calendar.getByRole('button', { name: 'Apply' }).click();
  await expect(calendar).toBeHidden();
}

/** The page's list of bookings. */
export const bookingsTable = (page) => page.getByRole('grid', { name: 'Bookings' }).or(page.getByRole('table', { name: 'Bookings' }));

/** New booking, to the row it adds: refused once by the server, then sent again as the same request. */
export async function bookByHand(page, api, today) {
  const table = bookingsTable(page);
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
}
