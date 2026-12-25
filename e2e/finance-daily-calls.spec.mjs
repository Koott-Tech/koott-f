// Story 16.2: the finance pages that move onto BoardUI parts show, compute and
// send exactly what they did. Written and passed against today's pages (koott-f
// 555ef55 + 33bd49a) before the rebuild: a therapist's finance page (amounts,
// the IST month it asks for, a preset range, the CSV, a row's commission edit),
// Salaries (a salary saved, the CSV), Users (the list's pages, add, edit,
// delete, bookings history) and Receipts (the payout receipt's e-mail body and
// the PDF bytes it e-mails and downloads, and a salary certificate's PDF).
// The clock is fixed at 5 Dec 2026, 10:00 IST, so dates, receipt numbers and
// the PDFs' own dates don't move. Selectors are the words on screen.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { openAs } from './support/smoke.mjs';
import { DOCTOR, RECEIPTS, SALARIES, SALARY_PEOPLE, USERS } from './support/staffDailyData.mjs';

const NOW = new Date('2026-12-05T04:30:00Z');
const sent = (requests, method, path) => requests.filter((r) => r.method === method && r.path === path);
const sha = (buf) => createHash('sha256').update(buf).digest('hex');

/** The PDFs' SHA-256 (dev server, receipt KTP0124 / KSC0124). Recorded again in story 5.11, when the file details (author, title) of the two templates were cleared; the pages drawn are the same pixel for pixel. */
const PDF_SHA = {
  payoutReceipt: 'e4489b739d8b8a6338fb105d6e7295e7263e2072a1ef22b5afeebd424888cb20',
  salaryCertificate: 'c39df43deec4520145a6b39f1fc2450aa8d24d987e907b5127e1176a0b1acc01',
};
const expectPdf = (name, digest) => {
  if (PDF_SHA[name] === null) console.log(`PDF_SHA ${name} ${digest}`); // eslint-disable-line no-console
  else expect(digest, name).toBe(PDF_SHA[name]);
};

/** Saves the next download and returns its name and bytes. */
async function download(page, click) {
  const [file] = await Promise.all([page.waitForEvent('download'), click()]);
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
}

let tab;
test.afterEach(async () => {
  await tab?.close();
  tab = null;
});

test('a therapist\'s finance page: the month it asks for, amounts, a preset, the CSV and a commission edit', async ({ browser }, testInfo) => {
  tab = await openAs(browser, testInfo, 'finance');
  const { page, requests } = tab;
  await page.clock.setFixedTime(NOW);
  tab.setApi({ ...DOCTOR, 'PUT /finance/sessions/s1/commission': {}, 'PUT /finance/sessions/s1': {} });
  await page.goto('/finance/doctors/p1');
  await expect(page.getByText('Ravi Rao').first()).toBeVisible();
  const profileQuery = () => sent(requests, 'GET', '/finance/doctors/p1/profile').at(-1)?.query;
  expect(profileQuery()).toEqual({ dateBasis: 'scheduled', dateFrom: '2026-12-01', dateTo: '2026-12-31' });

  // What the page shows: the summary and the rows' amounts, IST dates and the totals.
  for (const text of ['₹3,000.00', '₹1,800.00', '₹1,200.00', '₹900.00', '02 Dec 2026', '20 Dec 2026', '10:00 AM', '3:30 PM', 'Totals shown']) {
    await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
  }

  await page.getByRole('combobox').filter({ hasText: 'By session date' }).selectOption('booked');
  await expect.poll(profileQuery).toEqual({ dateBasis: 'booked', dateFrom: '2026-12-01', dateTo: '2026-12-31' });
  await page.getByRole('combobox').filter({ hasText: 'By session date' }).selectOption('scheduled');
  await expect.poll(profileQuery).toEqual({ dateBasis: 'scheduled', dateFrom: '2026-12-01', dateTo: '2026-12-31' });

  // The range picker's IST presets.
  await page.getByRole('button', { name: /2026 - / }).click();
  await page.getByRole('button', { name: 'Last month', exact: true }).click();
  await expect.poll(profileQuery).toEqual({ dateBasis: 'scheduled', dateFrom: '2026-11-01', dateTo: '2026-11-30' });
  await page.getByRole('button', { name: /2026 - / }).click();
  await page.getByRole('button', { name: 'Last 7 days', exact: true }).click();
  await expect.poll(profileQuery).toEqual({ dateBasis: 'scheduled', dateFrom: '2026-11-29', dateTo: '2026-12-05' });
  await page.getByRole('button', { name: /2026 - / }).click();
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect.poll(profileQuery).toEqual({ dateBasis: 'scheduled' });
  await expect(page.getByRole('button', { name: 'All dates' })).toBeVisible();

  // The CSV, byte for byte.
  const csv = await download(page, () => page.getByRole('button', { name: 'CSV', exact: true }).click());
  expect(csv.name).toBe('Ravi Rao-finance-all.csv');
  expect(csv.bytes.toString('utf8')).toBe([
    'Date,Time,Client,Type,First / Follow-up,Source,Payment Proof,Status,Session Amount,Doctor Commission,Company Commission,Booked At,Payout,Order',
    '"2026-12-02","10:00:00","Asha Menon","","First session","Razorpay","","completed","1500","900","600","01 Dec 2026","pending",""',
    '"2026-12-20","15:30:00","Joseph K","","Follow-up","Admin","","booked","1500","900","600","01 Dec 2026","not_due",""',
  ].join('\n'));
  const xlsx = await download(page, () => page.getByRole('button', { name: 'Excel', exact: true }).click());
  expect(xlsx.name).toBe('ravi-rao-finance-all-dates.xlsx');

  // Filters work on what's shown (no new call) and the totals follow.
  const before = requests.length;
  await page.getByPlaceholder('Search client name or email').fill('joseph');
  await expect(page.getByText('Asha Menon')).toHaveCount(0);
  await page.getByPlaceholder('Search client name or email').fill('');
  await page.getByRole('combobox').filter({ hasText: 'All payouts' }).selectOption('pending');
  await expect(page.getByText('Joseph K')).toHaveCount(0);
  await page.getByRole('combobox').filter({ hasText: 'All payouts' }).selectOption('all');
  expect(sent(requests.slice(before), 'GET', '/finance/doctors/p1/profile')).toHaveLength(0);

  // A row's commission edit: the therapist's share drives the company's.
  const row = page.getByRole('row', { name: /Asha Menon/ });
  await row.getByRole('button', { name: 'Edit finance values' }).click();
  await row.locator('input[type="number"]').nth(1).fill('1000');
  await expect(row.locator('input[type="number"]').nth(2)).toHaveValue('500');
  await row.locator('select').selectOption('no_show');
  await row.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Session finance values updated')).toBeVisible();
  expect(sent(requests, 'PUT', '/finance/sessions/s1/commission').map((r) => r.body)).toEqual([{ commission_amount: 500, session_amount: 1500, doctor_wallet: 1000 }]);
  expect(sent(requests, 'PUT', '/finance/sessions/s1').map((r) => r.body)).toEqual([{ status: 'no_show', status_was: 'completed' }]);
});

test('Salaries: the totals, a salary saved and the CSV', async ({ browser }, testInfo) => {
  tab = await openAs(browser, testInfo, 'finance');
  const { page, requests } = tab;
  await page.clock.setFixedTime(NOW);
  tab.setApi({ ...SALARIES, 'PATCH /people/user/u-anu': {} });
  await page.goto('/finance/salaries');
  await expect(page.getByText('Anu Joseph')).toBeVisible();
  await expect(page.getByText('₹32,000')).toBeVisible();

  await page.getByRole('button', { name: 'Therapists', exact: true }).click();
  await expect(page.getByText('Anu Joseph')).toHaveCount(0);
  await page.getByRole('button', { name: 'Other staff', exact: true }).click();
  await expect(page.getByText('Ravi Rao')).toHaveCount(0);
  await page.getByRole('button', { name: 'Everyone', exact: true }).click();

  const anu = page.getByText('Anu Joseph').locator('xpath=ancestor::div[.//input][1]');
  await anu.locator('input[type="number"]').fill('35000');
  await expect(page.getByText('₹35,000')).toBeVisible();
  await anu.getByRole('button', { name: 'Save' }).click();
  await expect(anu.getByRole('button', { name: 'Saved ✓' })).toBeVisible();
  expect(sent(requests, 'PATCH', '/people/user/u-anu').map((r) => r.body)).toEqual([{ salary_monthly: 35000 }]);

  const csv = await download(page, () => page.getByRole('button', { name: 'Download CSV' }).click());
  expect(csv.name).toBe('koott-salaries-2026-12.csv');
  expect(csv.bytes.toString('utf8')).toBe([
    '"Name","Email","Role","Job title","Teams","Monthly salary (INR)"',
    '"Anu Joseph","anu@e2e.test","Operations","Care coordinator","Operations","35000"',
    '"Ravi Rao","ravi@e2e.test","Therapist","Clinical psychologist","",""',
  ].join('\n'));
});

test('Users: pages, add, edit, delete and bookings history send what they did', async ({ browser }, testInfo) => {
  tab = await openAs(browser, testInfo, 'finance');
  const { page, requests } = tab;
  tab.setApi({ ...USERS, 'POST /admin/users': {}, 'PUT /admin/users/u-c1': {}, 'DELETE /admin/users/u-c1': {}, 'GET /admin/sessions/all': { sessions: [] } });
  await page.goto('/finance/users');
  await expect(page.getByText('Asha Menon')).toBeVisible();
  const listQuery = () => sent(requests, 'GET', '/admin/users').at(-1)?.query;
  expect(listQuery()).toEqual({ page: '1', limit: '10', role: 'client' });
  await expect(page.getByText('23 Users')).toBeVisible();

  await page.getByText('2', { exact: true }).last().click();
  await expect.poll(listQuery).toEqual({ page: '2', limit: '10', role: 'client' });
  await page.getByText('1', { exact: true }).last().click();
  await expect.poll(listQuery).toEqual({ page: '1', limit: '10', role: 'client' });
  await page.getByPlaceholder('Search by name or email...').fill('asha');
  await expect.poll(listQuery).toEqual({ page: '1', limit: '10', role: 'client', search: 'asha' });
  await page.getByPlaceholder('Search by name or email...').fill('');
  await expect.poll(listQuery).toEqual({ page: '1', limit: '10', role: 'client' });

  // Add a user.
  await page.getByRole('button', { name: 'Add User' }).first().click();
  await page.getByPlaceholder('John', { exact: true }).fill('Mira');
  await page.getByPlaceholder('Doe', { exact: true }).fill('Nair');
  await page.getByPlaceholder('john@example.com').fill(' Mira@E2E.test ');
  await page.getByPlaceholder('9876543210').fill('98765 43210');
  await page.getByPlaceholder("Child's name").fill('Tara');
  await page.getByPlaceholder('1–18').fill('6');
  await page.getByPlaceholder('Minimum 6 characters').fill('test-pass-1');
  await page.locator('button[type="submit"]').click();
  await expect.poll(() => sent(requests, 'POST', '/admin/users').length).toBe(1);
  expect(sent(requests, 'POST', '/admin/users')[0].body).toEqual({
    firstName: 'Mira', lastName: 'Nair', email: 'mira@e2e.test', phone: '+919876543210', child_name: 'Tara', child_age: '6', role: 'client', is_active: true, password: 'test-pass-1',
  });
  await expect(page.getByText('User added successfully')).toBeVisible();

  const openMenu = async () => {
    await page.getByRole('row', { name: /Asha Menon/ }).getByRole('button').last().click();
  };

  // Edit a user.
  await openMenu();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await expect(page.getByPlaceholder('John', { exact: true })).toHaveValue('Asha');
  await page.getByPlaceholder('Doe', { exact: true }).fill('Menon-Iyer');
  await page.locator('button[type="submit"]').click();
  await expect.poll(() => sent(requests, 'PUT', '/admin/users/u-c1').length).toBe(1);
  expect(sent(requests, 'PUT', '/admin/users/u-c1')[0].body).toEqual({
    firstName: 'Asha', lastName: 'Menon-Iyer', email: 'asha@e2e.test', phone: '+919999999999', child_name: 'Anu', child_age: '7', role: 'client', is_active: true, id: 'u-c1',
  });
  await expect(page.getByText('User updated successfully')).toBeVisible();

  // View details.
  await openMenu();
  await page.getByRole('menuitem', { name: 'View Details' }).click();
  await expect(page.getByText('Basic Information')).toBeVisible();
  await expect(page.getByText('7 years old')).toBeVisible();
  // The footer's Close (since 16.2 the modal's ✕ is named "Close" too).
  await page.getByRole('button', { name: 'Close', exact: true }).last().click();
  await expect(page.getByText('Basic Information')).toHaveCount(0);

  // Bookings history.
  await openMenu();
  await page.getByRole('menuitem', { name: 'Bookings history' }).click();
  await expect.poll(() => sent(requests, 'GET', '/admin/sessions/all').at(-1)?.query).toEqual({
    client_id: 'c1', page: '1', limit: '500', sort: 'scheduled_date', order: 'desc',
  });
  const history = page.getByRole('dialog', { name: 'Bookings history' });
  await expect(history.getByText('No bookings for this client.')).toBeVisible();
  await history.getByRole('button', { name: 'Close' }).first().click();
  await expect(history).toHaveCount(0);

  // Delete a user.
  await openMenu();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(page.getByText(/^Are you sure you want to delete Asha Menon\? This cannot be undone\..*Payments and receipts stay, without the name\.$/)).toBeVisible();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('User deleted successfully')).toBeVisible();
  expect(sent(requests, 'DELETE', '/admin/users/u-c1')).toHaveLength(1);
});

test('Receipts: the payout receipt e-mails and downloads the same PDF, and a salary certificate downloads', async ({ browser }, testInfo) => {
  tab = await openAs(browser, testInfo, 'finance');
  const { page, requests } = tab;
  await page.clock.setFixedTime(NOW);
  tab.setApi({
    ...RECEIPTS,
    ...SALARY_PEOPLE,
    ...DOCTOR,
    'GET /finance/payouts/pending': { payouts: [{ psychologist_id: 'p1', pending_payout_amount: 900 }] },
    'POST /finance/receipts/send-email': {},
  });
  page.on('dialog', (d) => d.dismiss());
  await page.goto('/finance/receipts');
  await page.getByRole('button', { name: /Payout Receipt - 2026/ }).click();
  await page.getByRole('combobox').filter({ hasText: 'Select recipient email' }).selectOption({ label: 'Ravi Rao — ravi@e2e.test' });
  await expect.poll(() => sent(requests, 'GET', '/finance/doctors/p1/profile').at(-1)?.query).toEqual({ dateFrom: '2026-12-01', dateTo: '2026-12-31', dateBasis: 'scheduled' });
  expect(sent(requests, 'GET', '/finance/payouts/pending').at(-1)?.query).toEqual({ month: '12', year: '2026' });
  await expect(page.getByText('Filling sessions')).toHaveCount(0);

  await page.getByRole('button', { name: 'Email', exact: true }).click();
  await expect(page.getByText('Email sent')).toBeVisible();
  const [mail] = sent(requests, 'POST', '/finance/receipts/send-email').map((r) => r.body);
  const { pdfBase64, ...rest } = mail;
  expect(rest).toEqual({ to: 'ravi@e2e.test', recipientName: 'Ravi Rao', template: 'payoutReceipt', receiptNo: expect.stringMatching(/^KTP\d{4}$/), fileName: expect.stringMatching(/\.pdf$/) });
  const mailed = Buffer.from(pdfBase64, 'base64');
  expectPdf('payoutReceipt', sha(mailed));

  await page.getByRole('button', { name: 'Download PDF' }).click();
  await expect(page.getByText('Confirm Download')).toBeVisible();
  const pdf = await download(page, () => page.getByRole('button', { name: 'Confirm & Download' }).click());
  expect(pdf.name).toBe(rest.fileName);
  expect(sha(pdf.bytes)).toBe(sha(mailed));
  await expect(page.getByText('Downloaded!')).toBeVisible();

  // A salary certificate for the first saved employee, whom the API gives.
  await page.goto('/finance/receipts');
  await page.getByRole('button', { name: /Salary Certificate/ }).click();
  await page.getByRole('combobox').filter({ hasText: 'Select employee' }).selectOption({ label: 'T-001 — Asha Varma — Care manager' });
  await page.getByLabel('Basic Pay').fill('30000');
  await page.getByRole('button', { name: 'Download PDF' }).click();
  const cert = await download(page, () => page.getByRole('button', { name: 'Confirm & Download' }).click());
  expect(cert.name).toMatch(/\.pdf$/);
  expectPdf('salaryCertificate', sha(cert.bytes));
  console.log(`PDF_NAMES ${rest.receiptNo} ${rest.fileName} | ${cert.name}`); // eslint-disable-line no-console
});
