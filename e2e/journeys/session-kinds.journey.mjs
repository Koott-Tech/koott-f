// Story 5.8: a session is moved to the free times of its own length, whichever koott-b
// answers, and cancelling one session of a package says only what koott-b said.
//
// The free times and the move are answered here as koott-b does: `now` cuts every
// session's own length and refuses a start that is not one of them (409 SLOT_TAKEN);
// `before` is koott-b before 5.8, which knows couple sessions and consultations only,
// answers 50-minute starts for any other word, and checks no child specialist's start.
// Everyone here is made up; the clock starts on Tue 8 Dec 2026, 10:00 IST.

import { expect, test } from '@playwright/test';
import { SESSION_ID, SINGLE_UPCOMING, rescheduleSession } from '../support/mock/fixtures/client.mjs';
import { THERAPISTS } from '../support/mock/fixtures/therapists.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const ID = SINGLE_UPCOMING.id;
const [, , LAKSHMI, , ANJALI] = THERAPISTS;
const MINUTES = { individual: 50, couple: 80, psychiatry_15: 15, psychiatry_30: 30 };
const CHILD = { cs_init_child: 90 };

const pad = (n) => String(n).padStart(2, '0');
/** The starts of a 9:00 to 13:00 day: the length and a 10-minute break, over and over. */
const startsOf = (minutes) => {
  const list = [];
  for (let t = 9 * 60; t + minutes <= 13 * 60; t += minutes + 10) list.push(`${pad(Math.floor(t / 60))}:${pad(t % 60)}:00`);
  return list;
};
const minutesFor = (type, api) => MINUTES[type] || (api === 'now' && CHILD[type]) || 50;
const daysBetween = (from, to) => {
  const days = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += 86_400_000) days.push(new Date(t).toISOString().slice(0, 10));
  return days;
};

/** What koott-b answers for this therapist's free times and for the move, in `state.takenSlots` too. */
function koottB({ api, therapist, booked }) {
  return {
    [`GET /availability/public/psychologist/${therapist.id}/slots`]: (ctx) => ({
      days: daysBetween(ctx.query.startDate, ctx.query.endDate).map((date) => ({
        date,
        slots: startsOf(minutesFor(ctx.query.type, api))
          .filter((time) => !(ctx.state.takenSlots || []).includes(`${date} ${time}`))
          .map((time) => ({ time, startsAt: new Date(`${date}T${time}+05:30`).toISOString() })),
      })),
    }),
    [`PUT /clients/sessions/${ID}/reschedule`]: (ctx) => {
      ctx.params.id = ID;
      const checked = api === 'now' || MINUTES[booked];
      if (checked && !startsOf(minutesFor(booked, api)).includes(ctx.body.new_time)) {
        return ctx.raw(409, { success: false, code: 'SLOT_TAKEN', message: 'That time is no longer available for this session. Please pick another slot.' });
      }
      return rescheduleSession(ctx);
    },
  };
}

const CASES = [
  { api: 'now', booked: 'psychiatry_15', therapist: LAKSHMI, minutes: 15, first: '9:25 AM', next: '9:50 AM', sent: '09:50:00' },
  { api: 'before', booked: 'psychiatry_15', therapist: LAKSHMI, minutes: 15, first: '9:25 AM', next: '9:50 AM', sent: '09:50:00' },
  { api: 'now', booked: 'cs_init_child', therapist: ANJALI, minutes: 90, first: '10:40 AM', next: '9:00 AM', sent: '09:00:00' },
  { api: 'before', booked: 'cs_init_child', therapist: ANJALI, minutes: 90, first: '10:00 AM', next: '11:00 AM', sent: '11:00:00' },
];

for (const { api: version, booked, therapist, minutes, first, next, sent } of CASES) {
  test(`${booked}, koott-b ${version} 5.8: moved at its own length, after one time was taken meanwhile`, async ({ page, baseURL }) => {
    const { api } = await startJourney(page, { baseURL, signedIn: true, overrides: koottB({ api: version, therapist, booked }) });
    api.state.addedSessions = [{
      ...SINGLE_UPCOMING,
      psychologist_id: therapist.id,
      psychologist: { id: therapist.id, first_name: therapist.first_name, last_name: therapist.last_name, designation: therapist.designation, cover_image_url: therapist.cover_image_url },
      package_id: 'k-1',
      package: { id: 'k-1', package_type: booked, session_count: 1 },
    }];
    const sheet = page.getByRole('dialog');

    await page.goto(`/profile/sessions/${ID}`);
    await expect(page.getByText(new RegExp(`, ${minutes} minutes$`))).toBeVisible();
    await page.getByRole('button', { name: 'Session options' }).click();
    await page.getByRole('menuitem', { name: 'Reschedule' }).click();
    await sheet.locator('[data-day="2026-12-11"]').click();
    await sheet.getByRole('button', { name: first, exact: true }).click();
    const taken = `2026-12-11 ${first.replace(/^(\d):/, '0$1:').replace(/ AM$/, ':00')}`;
    api.state.takenSlots = [taken]; // somebody else books it now
    await sheet.getByRole('button', { name: 'Move session' }).click();
    await expect(sheet.getByRole('alert')).toContainText('Oops! That slot was just booked');

    await sheet.locator('[data-day="2026-12-11"]').click();
    await expect(sheet.getByRole('button', { name: first, exact: true })).toHaveCount(0);
    await sheet.getByRole('button', { name: next, exact: true }).click();
    await sheet.getByRole('button', { name: 'Move session' }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByText(/^Moved\. /)).toBeVisible();

    const moves = api.requests.filter((r) => r.method === 'PUT' && r.path === `/clients/sessions/${ID}/reschedule`);
    expect(moves.map((r) => r.body.new_time)).toEqual([taken.slice(11), sent]);
    const asked = api.requests.filter((r) => r.path === `/availability/public/psychologist/${therapist.id}/slots`).map((r) => r.query.type);
    expect(new Set(asked)).toEqual(new Set([booked]));
    expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
  });
}

test('one session of a package is cancelled: no refund is stated, there or on the lists', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, {
    baseURL,
    signedIn: true,
    overrides: {
      [`PUT /clients/sessions/${SESSION_ID}/cancel`]: (ctx) => {
        ctx.state.sessionChanges = { [SESSION_ID]: { status: 'canceled' } };
        return ctx.raw(200, { success: true, message: 'Your session is cancelled.', data: { outcome: 'cancelled', refund: null, sessionId: SESSION_ID } });
      },
    },
  });
  const sheet = page.getByRole('dialog');
  await page.goto(`/profile/sessions/${SESSION_ID}`);
  await page.getByRole('button', { name: 'Reschedule or cancel' }).click();
  await sheet.getByRole('button', { name: 'Cancel this session' }).click();
  await expect(sheet.getByRole('heading', { name: 'Would another time help?' })).toBeVisible();
  await expect(sheet).not.toContainText(/refund|₹/i);
  await sheet.getByRole('button', { name: 'Cancel this session' }).click();
  await sheet.getByRole('button', { name: 'Yes, cancel' }).click();
  await expect(sheet.getByRole('status')).toHaveText('Your session is cancelled.');
  await expect(sheet).not.toContainText(/refund|₹|working days/i);
  await sheet.getByRole('button', { name: 'Close' }).last().click();
  await expect(page.locator('[data-session-details] [data-session-chip]')).toHaveText('Cancelled');
  await page.goto('/profile/refunds');
  await expect(page.getByRole('article')).toHaveCount(2); // the two earlier ones
  await expect(page.getByRole('article').filter({ hasText: 'B7E1C2D4' })).toHaveCount(0);
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
});

test.describe('a visitor in New York', () => {
  test.use({ timezoneId: 'America/New_York' });

  test('India\'s clock decides the 24 hours: five minutes over is hers to move, five under is the team\'s', async ({ page, baseURL }) => {
    const { api } = await startJourney(page, { baseURL, signedIn: true });
    const sheet = page.getByRole('dialog');
    const openAt = async (time) => {
      api.state.sessionChanges = { [SESSION_ID]: { scheduled_date: '2026-12-09', scheduled_time: time } };
      await page.goto(`/profile/sessions/${SESSION_ID}`);
      await page.getByRole('button', { name: 'Session options' }).click();
    };
    const move = page.getByRole('menuitem', { name: 'Reschedule' });
    await openAt('10:05:00');
    await move.click();
    await expect(sheet.getByRole('heading', { name: 'Move to' })).toBeVisible();
    await expect(sheet.getByRole('group', { name: 'Choose a day' })).toBeVisible();

    // Under 24 hours the menu's two changes are off, with the reason (31 Dec); the sheet asks the team.
    await openAt('09:55:00');
    await expect(move).toBeDisabled();
    await expect(page.getByRole('menuitem', { name: 'Cancel booking' })).toBeDisabled();
    await expect(page.getByText('Less than 24 hours to go, so moving and cancelling are off here. Our care team can help.')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(move).toHaveCount(0);
    await page.getByRole('button', { name: 'Reschedule or cancel' }).click();
    await sheet.getByRole('button', { name: /Change Date & Time/ }).click();
    await expect(sheet.getByRole('heading', { name: 'Change date & time' })).toBeVisible();
    await expect(sheet).toContainText('Less than 24 hours to go');
  });
});
