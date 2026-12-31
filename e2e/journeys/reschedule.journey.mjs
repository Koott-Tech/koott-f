// Journey 3: reschedule a session (EXPERIENCE.md › Key flows, Flow 2), in the change
// sheet on the session (story 5.2; /dashboard is gone): My sessions → the session →
// "Reschedule or cancel" → the sheet → Change Date & Time → Fri 11 Dec, 7:30 PM →
// the toast, and Session details shows the new time. Then a session inside 24 hours
// (the late step: a request to the team, or WhatsApp to Operations), and a server
// error that keeps the chosen time.
//
// Thu 10 Dec, 6:00 PM IST is 56 hours after the fixtures' "now", so the client may
// move it herself (24-hour rule).

import { expect, test } from '@playwright/test';
import { SESSION_ID } from '../support/mock/fixtures/client.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const RESCHEDULE = `/clients/sessions/${SESSION_ID}/reschedule`;
const sheetOf = (page) => page.getByRole('dialog');
const pickFriday730 = async (sheet) => {
  await sheet.locator('[data-day="2026-12-11"]').click();
  await sheet.getByRole('button', { name: '7:30 PM', exact: true }).click();
  await expect(sheet.getByRole('heading', { name: 'Move your session?' })).toBeVisible();
  await expect(sheet).toContainText('Fri, 11 Dec, 7:30 PM');
};

test('reschedule a session', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL, signedIn: true });
  const card = (text) => page.getByRole('article').filter({ hasText: text });
  const sheet = sheetOf(page);

  await test.step('My sessions lists the upcoming session', async () => {
    await page.goto('/profile/sessions');
    await expect(page.getByRole('heading', { name: 'My sessions', level: 1 })).toBeVisible();
    await expect(card('Thu, 10 Dec, 6:00 PM')).toBeVisible();
    await scanScreen(page, 'My sessions');
  });

  await test.step('The card opens the session', async () => {
    await card('Thu, 10 Dec, 6:00 PM').getByRole('button', { name: /^Session with Meera Nair.*, details$/ }).click();
    await expect(page).toHaveURL(new RegExp(`/profile/sessions/${SESSION_ID}$`));
    await expect(page.getByRole('button', { name: 'Reschedule or cancel' })).toBeVisible();
    await scanScreen(page, 'Session details');
  });

  await test.step('Reschedule or cancel opens the sheet on the session, the URL staying', async () => {
    await page.getByRole('button', { name: 'Reschedule or cancel' }).click();
    await expect(sheet.getByRole('heading', { name: 'Manage your session' })).toBeVisible();
    await expect(sheet).toContainText('Meera Nair · Thu, 10 Dec 2026 · 6:00 pm');
    await expect(page).toHaveURL(new RegExp(`/profile/sessions/${SESSION_ID}$`));
    await scanScreen(page, 'Change sheet · choices', { include: '[role="dialog"]' });
  });

  await test.step('Change Date & Time: booking\'s days and times, and when the session is now', async () => {
    await sheet.getByRole('button', { name: /Change Date & Time/ }).click();
    await expect(sheet.getByRole('heading', { name: 'Move to' })).toBeVisible();
    await expect(sheet.getByRole('group', { name: 'Choose a day' })).toBeVisible();
    await expect(sheet.getByText('Now on Thu, 10 Dec, 6:00 PM')).toBeVisible();
    await scanScreen(page, 'Change sheet · time', { include: '[role="dialog"]' });
  });

  await test.step('Fri 11 Dec, 7:30 PM: the IST date and time are sent; the toast says where it moved', async () => {
    await pickFriday730(sheet);
    await sheet.getByRole('button', { name: 'Move session' }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByText('Moved. Meera knows too')).toBeVisible();
    const put = api.requests.filter((r) => r.method === 'PUT' && r.path === RESCHEDULE);
    expect(put).toHaveLength(1);
    expect(put[0].body).toEqual({ new_date: '2026-12-11', new_time: '19:30:00', psychologist_id: 'a3f1c2d4-1111-4a6b-9c01-000000000001' });
  });

  await test.step('Session details shows the new time; My sessions too', async () => {
    await expect(page.locator('[data-session-clock]').first()).toContainText('Fri, 11 Dec, 7:30 PM');
    await expect(page).toHaveURL(new RegExp(`/profile/sessions/${SESSION_ID}$`));
    // react-aria's Button announces its loading state through its live announcer, by
    // the button's id; that node outlives the closed sheet for 7 s and axe reads it as
    // an unnamed image. Scan once it has cleared (the toast has gone by then too).
    await expect.poll(() => page.locator('[data-live-announcer] [role="img"]').count(), { timeout: 12_000 }).toBe(0);
    await scanScreen(page, 'Session details · moved');
    await page.goto('/profile/sessions');
    await expect(card('Fri, 11 Dec, 7:30 PM')).toBeVisible();
    // The old time is only there struck through, as the time it was moved from.
    await expect(card('Thu, 10 Dec, 6:00 PM').locator('[data-session-clock]').filter({ hasText: 'Thu, 10 Dec' })).toHaveCount(0);
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
});

test('inside 24 hours: the late step sends a request to the team, or WhatsApp to Operations', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL, signedIn: true });
  // The session moves to tonight, 8:00 PM IST (ten hours away).
  api.state.sessionChanges = { [SESSION_ID]: { scheduled_date: '2026-12-08', scheduled_time: '20:00:00' } };
  const sheet = sheetOf(page);

  await test.step('Change Date & Time goes to the rule', async () => {
    await page.goto(`/profile/sessions/${SESSION_ID}`);
    await page.getByRole('button', { name: 'Reschedule or cancel' }).click();
    await sheet.getByRole('button', { name: /Change Date & Time/ }).click();
    await expect(sheet.getByRole('heading', { name: 'Change date & time' })).toBeVisible();
    await expect(sheet).toContainText('Less than 24 hours to go');
    await expect(sheet).toContainText("Your session is less than 24 hours away, so it can't be moved here.");
    await expect(sheet).toContainText('Your session stays as it is until our team gets back to you.');
    const wa = sheet.getByRole('link', { name: /Talk to Operations on WhatsApp/ });
    await expect(wa).toHaveAttribute('href', `https://wa.me/910000000000?text=${encodeURIComponent("Hi Koott, I'd like to reschedule my session with Meera Nair on Tue, 8 Dec 2026 at 8:00 pm.")}`);
    await scanScreen(page, 'Change sheet · late', { include: '[role="dialog"]' });
  });

  await test.step('Send a request to our team: one request, koott-b\'s words', async () => {
    await sheet.getByRole('button', { name: 'Send a request to our team' }).click();
    await expect(sheet.getByRole('status')).toHaveText('Your request has been sent to our team. We will contact you soon.');
    const sent = api.requests.filter((r) => r.method === 'POST' && r.path === `/clients/sessions/${SESSION_ID}/change-request`);
    expect(sent.map((r) => r.body)).toEqual([{ kind: 'reschedule' }]);
    expect(api.requests.some((r) => r.path === RESCHEDULE)).toBe(false);
    await scanScreen(page, 'Change sheet · request sent', { include: '[role="dialog"]' });
    await sheet.getByRole('button', { name: 'Close' }).last().click();
    await expect(sheet).toBeHidden();
  });

  await test.step('Asked again, the sheet says the request is already with the team', async () => {
    await page.getByRole('button', { name: 'Reschedule or cancel' }).click();
    await expect(sheet).toContainText('Reschedule requested');
    await sheet.getByRole('button', { name: /Change Date & Time/ }).click();
    await expect(sheet.getByRole('status')).toHaveText('Your request is already with our team. We will contact you soon.');
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
});

test('a server error keeps the chosen time; a time taken meanwhile offers the nearest one', async ({ page, baseURL }) => {
  let failures = 1;
  const { api } = await startJourney(page, {
    baseURL,
    signedIn: true,
    overrides: {
      [`PUT ${RESCHEDULE}`]: (ctx) => {
        if (failures > 0) { failures -= 1; return ctx.raw(500, { success: false, message: 'Something went wrong. Please try again.' }); }
        return ctx.raw(409, { success: false, code: 'SLOT_TAKEN', message: 'That time is no longer available for this session. Please pick another slot.' });
      },
    },
  });
  const sheet = sheetOf(page);

  await test.step('A 500: the message in the sheet, 7:30 PM still chosen', async () => {
    await page.goto(`/profile/sessions/${SESSION_ID}`);
    await page.getByRole('button', { name: 'Session options' }).click();
    await page.getByRole('menuitem', { name: 'Reschedule' }).click();
    await expect(sheet.getByRole('heading', { name: 'Move to' })).toBeVisible();
    await pickFriday730(sheet);
    await sheet.getByRole('button', { name: 'Move session' }).click();
    await expect(sheet.getByRole('alert')).toContainText('Something went wrong. Please try again.');
    await expect(sheet.getByRole('heading', { name: 'Move your session?' })).toBeVisible();
    await expect(sheet).toContainText('Fri, 11 Dec, 7:30 PM');
    await scanScreen(page, 'Change sheet · error', { include: '[role="dialog"]' });
  });

  await test.step('Taken meanwhile: the notice and the nearest free time, in the sheet', async () => {
    await sheet.getByRole('button', { name: 'Move session' }).click();
    const notice = sheet.getByRole('alert');
    await expect(notice).toContainText('Oops! That slot was just booked');
    await expect(notice).toContainText('Someone else booked Fri 11 Dec, 7:30 PM before you could finish.');
    await expect(notice.getByRole('button', { name: /^Book .* instead$/ })).toBeVisible();
    await scanScreen(page, 'Change sheet · taken', { include: '[role="dialog"]' });
    expect(api.requests.filter((r) => r.method === 'PUT' && r.path === RESCHEDULE)).toHaveLength(2);
  });

  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
});
