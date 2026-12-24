// Operations' daily tools (story 5.3): a record for a new client whose phone is in use and one
// whose is not, the drawer's source line, a couple package in Edit, a date that has passed, Book
// next with 80 minutes, and a salary certificate with extra earnings. No backend: see
// support/mockBackend.mjs. Everyone is made up.
import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { CLIENT, MAYBE_SPLIT, THERAPIST, mockBackend, signIn, ymd } from './support/mockBackend.mjs';
import { openAs } from './support/smoke.mjs';
import { RECEIPTS } from './support/staffDailyData.mjs';

const WHATS_NEW_VERSION = fs.readFileSync(new URL('../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];
const NOTHING_SENT = 'This is in the past. No email, WhatsApp or calendar event will be sent to the client or the therapist.';

const yesterday = new Date();
yesterday.setDate(yesterday.getDate() - 1);

/** `locator` is in view and nothing in or around it moves any more. */
const atRest = async (locator) => {
  await locator.scrollIntoViewIfNeeded();
  await locator.evaluate(async (el) => {
    const frame = () => new Promise(requestAnimationFrame);
    let last = '';
    for (let same = 0; same < 5;) {
      await frame();
      const { x, y, width } = el.getBoundingClientRect();
      const now = `${x} ${y} ${width}`;
      same = now === last ? same + 1 : 0;
      last = now;
    }
  });
};

/**
 * A scroll of the page closes an open list or calendar, and Playwright scrolls to what it clicks
 * while that still moves: this waits until it is at rest, as a person does.
 */
const press = async (locator) => {
  await atRest(locator);
  await locator.click();
};

/** Yesterday in a DateField (BoardUI DatePicker) named `label` inside `scope`. */
async function pickYesterday(page, scope, label) {
  await press(scope.getByRole('group', { name: label, exact: true }).getByRole('button'));
  const calendar = page.getByRole('dialog', { name: label });
  await expect(calendar).toBeVisible();
  if (yesterday.getMonth() !== new Date().getMonth()) await press(calendar.getByRole('button', { name: 'Previous' }));
  const day = yesterday.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  await press(calendar.getByRole('button', { name: new RegExp(day) }));
  await press(calendar.getByRole('button', { name: 'Apply' }));
  await expect(calendar).toBeHidden();
}

/** Take an option of a list. */
async function choose(page, scope, button, option) {
  await press(scope.getByRole('button', { name: button }));
  await press(page.getByRole('option', { name: option, exact: true }));
}

async function typeTime(page, scope) {
  await choose(page, scope, /Hour$/, '03');
  await choose(page, scope, /Minute$/, '35');
  await choose(page, scope, /AM or PM$/, 'PM');
}

async function openBookings(page, prepare = () => {}) {
  const api = await mockBackend(page);
  prepare(api.state);
  await signIn(page);
  await page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);
  await page.goto('/admin/bookings');
  const table = page.getByRole('grid', { name: 'Bookings' }).or(page.getByRole('table', { name: 'Bookings' }));
  await expect(table.getByText('Kiran Das')).toBeVisible();
  return { api, table };
}

test('Add record for a new client, its source line, and a couple package in Edit', async ({ page }) => {
  const { api, table } = await openBookings(page, (state) => {
    state.clientInUse = { id: 'c1', first_name: 'Asha', last_name: 'Menon', email: 'asha@e2e.test', phone_number: '+919999999999' };
  });
  await page.getByRole('button', { name: 'Add record' }).click();
  const form = page.getByRole('dialog', { name: 'Add session record' });
  await form.getByRole('radio', { name: 'New client' }).click();
  await form.getByLabel('First name').fill('Meera');
  await form.getByLabel('Last name').fill('Test');
  await form.getByLabel('Email').fill('meera@e2e.test');
  await form.getByLabel(/^Phone/).fill('9999999999');
  await form.getByRole('combobox', { name: 'Therapist' }).fill('Ravi');
  await press(page.getByRole('option', { name: /Ravi Rao/ }));
  await pickYesterday(page, form, 'Session date');
  await form.getByRole('button', { name: '10:00 AM' }).click();
  await form.getByRole('button', { name: 'Add record' }).click();

  // The phone is somebody's already: that client is offered, and no record is made.
  await expect(form.getByText('A client with this phone number already exists.')).toBeVisible();
  await expect(form.getByRole('button', { name: 'Use Asha Menon' })).toBeVisible();
  expect(api.find('POST', '/admin/bookings/record-only')).toHaveLength(0);

  // Another phone: a new client, then the record.
  api.state.clientInUse = null;
  await form.getByLabel(/^Phone/).fill('9000000001');
  await form.getByRole('button', { name: 'Add record' }).click();
  await expect(form).toBeHidden();
  const [refused, made] = api.find('POST', '/admin/users');
  expect(refused.body).toMatchObject({ refuse_known_phone: true, email: 'meera@e2e.test' });
  expect(made.body.phone_number).toMatch(/9000000001$/);
  // koott-b makes the password; the client uses "Forgot password".
  expect(made.body).not.toHaveProperty('password');
  const [record] = api.find('POST', '/admin/bookings/record-only');
  expect(record.body).toMatchObject({ client_id: 'c-new', scheduled_date: ymd(yesterday), scheduled_time: '10:00', request_key: expect.any(String) });

  await table.getByText('meera@e2e.test').click();
  const drawer = page.getByRole('dialog', { name: 'Meera Test' });
  await expect(drawer.getByText('Added as a record of a session. No Meet link, email or WhatsApp was sent.')).toBeVisible();
  await expect(drawer.locator('dt', { hasText: /^Source$/ }).locator('+ dd')).toHaveText('Add record');

  await drawer.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('dialog', { name: 'More actions' }).getByRole('button', { name: 'Edit', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Edit booking' });
  await choose(page, edit, /Session type/, 'Couple package of 3');
  await expect(edit.getByLabel('Sessions in package')).toHaveValue('3');
  await edit.getByRole('button', { name: 'Save changes' }).click();
  await expect(edit).toBeHidden();
  const [saved] = api.find('PUT', '/admin/sessions/s-record');
  expect(saved.body).toMatchObject({ session_type: 'couple', session_count: 3 });
  expect(saved.body).not.toHaveProperty('type_choice');
  await expect(drawer.locator('dt', { hasText: /^Session type$/ }).locator('+ dd')).toHaveText('Couple Package (1/3)');
});

test('a date that has passed: Reschedule, and Book next with 80 minutes', async ({ page }) => {
  const { api, table } = await openBookings(page, (state) => {
    state.sessions.push({
      ...state.sessions[0], id: 's-pack', status: 'completed', scheduled_date: ymd(yesterday),
      client: { id: 'c3', first_name: 'Meera', last_name: 'Test', phone_number: '+919000000001', user: { email: 'meera@e2e.test' } },
      package_id: 'k-1', package: { id: 'k-1', package_type: 'package_3', session_count: 3 }, package_session_number: 1, session_count: 3, session_minutes: 50,
    });
  });
  await table.getByText('kiran@e2e.test').click();
  const drawer = page.getByRole('dialog', { name: 'Kiran Das' });
  await drawer.getByRole('button', { name: 'Reschedule' }).click();
  const move = page.getByRole('dialog', { name: 'Reschedule' });
  await expect(move.getByText(NOTHING_SENT)).toHaveCount(0);
  await pickYesterday(page, move, 'New date');
  await expect(move.getByText(NOTHING_SENT)).toBeVisible();
  await typeTime(page, move);
  await move.getByRole('button', { name: 'Reschedule' }).click();
  await expect(move).toBeHidden();
  const [moved] = api.find('PUT', '/admin/sessions/s-other');
  expect(moved.body).toMatchObject({ scheduled_date: ymd(yesterday), scheduled_time: '15:35:00', status: 'rescheduled' });
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await expect(page).not.toHaveURL(/[?&]booking=/);

  await table.getByText('meera@e2e.test').click();
  await page.getByRole('dialog', { name: 'Meera Test' }).getByRole('button', { name: /^Book next/ }).click();
  const next = page.getByRole('dialog', { name: /^Book next/ });
  await next.getByRole('radio', { name: '80', exact: true }).click();
  await pickYesterday(page, next, 'Date');
  await typeTime(page, next);
  await expect(next.getByText(NOTHING_SENT)).toBeVisible();
  await next.getByRole('button', { name: 'Book next session' }).click();
  await expect(next).toBeHidden();
  const [booked] = api.find('POST', '/admin/bookings/book-package-next-session');
  expect(booked.body).toMatchObject({ duration_minutes: 80, scheduled_date: ymd(yesterday), scheduled_time: '15:35:00' });
});

for (const width of [1280, 390]) {
  test(`Book next for a package without a plan, which may lie in pieces, at ${width}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 860 });
    const api = await mockBackend(page);
    api.state.packages = [{
      client_id: CLIENT.id, psychologist_id: THERAPIST.id, package_id: null, package_group_id: null, session_id: 's-first', maybe_split: true,
      client: CLIENT, psychologist: THERAPIST, session_minutes: 50, upcoming_sessions: [],
      package: { id: null, name: 'Package (7 sessions)', package_type: 'grouped', session_count: 7, total_sessions: 7, completed_sessions: 1, remaining_sessions: 6, can_book_next: true, source: 'grouped' },
    }];
    api.state.otherSessions = [
      { session_id: 's-old-1', scheduled_date: '2026-11-12', scheduled_time: '16:00:00', status: 'completed' },
      { session_id: 's-old-2', scheduled_date: '2026-11-19', scheduled_time: '16:00:00', status: 'cancelled' },
    ];
    await signIn(page, 'operations');
    await page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);
    await page.goto('/operations/bookings?view=packages');
    await page.getByRole('button', { name: /Book next session/ }).click();
    const next = page.getByRole('dialog', { name: 'Book next session' });
    await expect(next.getByText('Package: 1/7 done, 6 left')).toBeVisible();
    await pickYesterday(page, next, 'Date');
    await typeTime(page, next);
    await next.getByRole('button', { name: 'Book next session' }).click();
    await expect(next.getByRole('alert')).toHaveText(MAYBE_SPLIT);
    await expect(next.getByText('12 Nov 2026, 4:00 PM · Completed')).toBeVisible();
    await testInfo.attach('asked', { body: await page.screenshot({ path: testInfo.outputPath('asked.png') }), contentType: 'image/png' });
    await press(next.getByText('This is a package of its own'));
    await next.getByRole('button', { name: 'Book next session' }).click();
    await expect(next).toBeHidden();
    const sent = api.find('POST', '/admin/bookings/book-package-next-session').map((r) => r.body);
    const same = { session_id: 's-first', scheduled_date: ymd(yesterday), scheduled_time: '15:35:00' };
    expect(sent).toEqual([same, { ...same, separate_package: true }]);
  });
}

test('a salary certificate with three extra earnings', async ({ browser }, testInfo) => {
  const tab = await openAs(browser, testInfo, 'finance');
  const { page } = tab;
  tab.setApi({ ...RECEIPTS });
  await page.goto('/finance/receipts');
  await page.getByRole('button', { name: /Salary Certificate/ }).click();
  const add = page.getByRole('button', { name: 'Add an earning' });
  for (const [i, [name, amount]] of [['Festival bonus', '500'], ['Night shift', '1000'], ['Referral award', '1500']].entries()) {
    await add.click();
    await page.getByLabel(`Extra earning ${i + 1}: name`).fill(name);
    await page.getByLabel(`Extra earning ${i + 1}: amount`).fill(amount);
  }
  await expect(add).toBeDisabled();
  await page.getByLabel('Employee Name').fill('Asha Varma');

  await page.getByRole('button', { name: 'Download PDF' }).click();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Confirm & Download' }).click()]);
  expect(file.suggestedFilename()).toMatch(/\.pdf$/);
  expect(fs.statSync(await file.path()).size).toBeGreaterThan(10_000);
  // The saved draft brings them back.
  await page.getByRole('button', { name: 'Save', exact: true }).first().click();
  await page.reload();
  await page.getByRole('button', { name: /Salary Certificate/ }).click();
  await expect(page.getByLabel('Extra earning 3: name')).toHaveValue('Referral award');
  await expect(page.getByLabel('Extra earning 3: amount')).toHaveValue('1500');
  await tab.close();
});
