// Story 6.3 (requirements 4, 6, 7, 8): /event-list (D6.1) and an event's page on the 12 Dec
// design, with registration tied to the signed-in user.
//
// /event-list: Upcoming (the bare address) and Past (?tab=past, switched in place);
// cancelled events sit under Past. An event's page: signed out, "Request to
// join" opens the login sheet and, once signed in, the request goes with no
// second tap; Cancel asks once, then DELETE; Live (the fixtures' clock) shows
// the join link only to a registered visitor, from the signed-in read; Ended
// and Cancelled show their cards; a therapist's account and a 409 show
// koott-b's line in the card with Try again.
// Security: the server HTML is the same with and without the session cookie,
// and neither it nor the page's payload carries the join link.

import { expect, test } from '@playwright/test';
import { EVENT_SLUGS, JOIN_LINK, REGISTERED, REGISTRATION_LINES } from '../support/mock/fixtures/events.mjs';
import { LOGIN_CODE, LOGIN_PHONE } from '../support/mock/fixtures/auth.mjs';
import { signIn } from '../support/mockBackend.mjs';
import { SESSION_COOKIE } from '../support/mock/session.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const UPCOMING = `/event-details/${EVENT_SLUGS.upcoming}`;
const regPath = (slug) => `/events/${slug}/registration`;
const card = (page) => page.locator('[data-registration]');
const sent = (api, method, slug) => api.requests.filter((r) => r.method === method && r.path === regPath(slug));
const posts = (api, slug) => sent(api, 'POST', slug);
const deletes = (api, slug) => sent(api, 'DELETE', slug);

/** A page's server HTML from its frame's main to the footer, scripts and nonces left out. */
const bodyOf = (html) => {
  const clean = html.replace(/<script\b[\s\S]*?<\/script>/g, '').replace(/\snonce="[^"]*"/g, '');
  const at = clean.indexOf('<main');
  const end = clean.indexOf('<footer', at);
  return clean.slice(at, end > at ? end : undefined);
};

test('/event-list: Upcoming and Past, in the address, cancelled under Past', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL });
  await page.goto('/event-list');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Upcoming Mental Health Workshops');
  const upcoming = page.getByRole('tabpanel');
  await expect(upcoming.getByRole('heading', { name: 'Marital Conflict Workshop - April' })).toBeVisible();
  await expect(upcoming.getByRole('heading', { name: 'Exam Stress Workshop - May' })).toHaveCount(0);
  await scanScreen(page, 'Events · Upcoming');

  await page.getByRole('tab', { name: 'Past' }).click();
  await expect(page).toHaveURL(/\/event-list\?tab=past$/);
  const past = page.getByRole('tabpanel');
  await expect(past.getByRole('heading', { name: 'Sleep and Stress Workshop - November' })).toBeVisible();
  await expect(past.locator('[data-event-card="e2e-exam-stress-workshop"]')).toContainText('Cancelled');

  await page.getByRole('tab', { name: 'Upcoming' }).click();
  await expect(page).toHaveURL(/\/event-list$/);

  await page.goto('/event-list?tab=past');
  await expect(page.getByRole('tab', { name: 'Past' })).toHaveAttribute('aria-selected', 'true');
  expect(new URL(await page.locator('link[rel="canonical"]').getAttribute('href')).pathname).toBe('/event-list');

  await page.getByRole('tab', { name: 'Upcoming' }).click();
  await page.locator('[data-event-card="e2e-marital-conflict-workshop"]').getByRole('link', { name: /^Details/ }).click();
  await expect(page).toHaveURL(new RegExp(`${UPCOMING}$`));
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
});

test('signed out: Request to join → log in → registered with no second tap; Cancel asks once', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL });
  await page.goto(UPCOMING);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Marital Conflict Workshop - April');
  await expect(card(page)).toHaveAttribute('data-registration', 'unknown');
  await scanScreen(page, 'Event · upcoming');

  await page.getByRole('button', { name: 'Request to join' }).click();
  const sheet = page.getByRole('dialog', { name: 'Sign in to Koott' });
  await expect(sheet).toBeVisible();
  expect(posts(api, EVENT_SLUGS.upcoming)).toHaveLength(0);
  await sheet.getByRole('textbox', { name: /WhatsApp number/ }).fill(LOGIN_PHONE);
  await sheet.getByRole('button', { name: 'Continue' }).click();
  await sheet.getByRole('textbox', { name: 'Digit 1 of 6' }).pressSequentially(LOGIN_CODE);

  await expect(card(page)).toHaveAttribute('data-registration', 'registered');
  await expect(page.getByText('You’re registered').first()).toBeVisible();
  expect(posts(api, EVENT_SLUGS.upcoming)).toHaveLength(1);
  expect(page.url()).not.toContain('meet.google');
  // The shared Button announces its busy state through react-aria's live region (an
  // empty role="img" node labelled by the button), which stays a few seconds after
  // the press; scan once react-aria has removed it (as login.journey does).
  // react-aria adds it 100 ms late: see it come before waiting for it to go (as in the login journey).
  const busyNode = page.locator('[data-live-announcer] [role="img"]');
  await expect(busyNode).toHaveCount(1);
  await expect(busyNode).toHaveCount(0, { timeout: 10_000 });
  await scanScreen(page, 'Event · registered');

  await test.step('Add to calendar builds the file in the browser (no address carries it)', async () => {
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Add to calendar' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe(`${EVENT_SLUGS.upcoming}.ics`);
    expect(file.url()).toMatch(/^blob:/);
  });

  await test.step('Cancel asks once, then DELETE', async () => {
    await page.getByRole('button', { name: 'Cancel registration' }).click();
    expect(deletes(api, EVENT_SLUGS.upcoming)).toHaveLength(0);
    await page.getByRole('button', { name: 'Yes, cancel' }).click();
    await expect(card(page)).toHaveAttribute('data-registration', 'not-registered');
    await expect(page.getByRole('button', { name: 'Request to join' })).toBeVisible();
    expect(deletes(api, EVENT_SLUGS.upcoming)).toHaveLength(1);
  });
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
});

test('Live: the join link only for a registered visitor, from the signed-in read', async ({ page, baseURL }) => {
  const live = `/event-details/${EVENT_SLUGS.live}`;
  await test.step('not registered: still Request to join, no link', async () => {
    await startJourney(page, { baseURL, signedIn: true });
    await page.goto(live);
    await expect(page.locator('[data-event-state="live"]')).toHaveCount(1);
    await expect(card(page)).toHaveAttribute('data-registration', 'not-registered');
    await expect(page.getByRole('button', { name: 'Request to join' })).toBeVisible();
    await expect(page.locator(`a[href="${JOIN_LINK}"]`)).toHaveCount(0);
  });
});

test('Live and registered: Join on Google Meet', async ({ page, baseURL }) => {
  await startJourney(page, { baseURL, signedIn: true, overrides: { [`GET ${regPath(EVENT_SLUGS.live)}`]: REGISTERED } });
  await page.goto(`/event-details/${EVENT_SLUGS.live}`);
  await expect(page.locator('[data-reg-state="live"]')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Join on Google Meet' })).toHaveAttribute('href', JOIN_LINK);
  await expect(page.locator('[data-event-status="live"]')).toHaveText('Live now');
  await scanScreen(page, 'Event · live');
});

test('Ended and Cancelled show their cards', async ({ page, baseURL }) => {
  await startJourney(page, { baseURL });
  await page.goto(`/event-details/${EVENT_SLUGS.ended}`);
  await expect(page.locator('[data-reg-state="ended"]').getByRole('link', { name: 'See upcoming events' })).toHaveAttribute('href', '/event-list');
  await expect(page.locator('[data-event-status="ended"]')).toHaveText('Past event');
  await scanScreen(page, 'Event · ended');

  await page.goto(`/event-details/${EVENT_SLUGS.cancelled}`);
  const cancelled = page.locator('[data-reg-state="cancelled"]');
  await expect(cancelled).toContainText('This event has been cancelled');
  await expect(cancelled).toContainText('If you paid, your refund follows our refund policy.');
  await expect(cancelled.getByRole('link', { name: 'See other events' })).toHaveAttribute('href', '/event-list');
  await scanScreen(page, 'Event · cancelled');
});

test('a therapist’s account and a 409: koott-b’s line in the card, with Try again', async ({ page, baseURL }) => {
  await startJourney(page, { baseURL });
  await signIn(page, 'psychologist');
  await page.goto(UPCOMING);
  await page.getByRole('button', { name: 'Request to join' }).click();
  await expect(card(page).getByRole('alert')).toContainText(REGISTRATION_LINES.notAUser);
  await expect(card(page).getByRole('button', { name: 'Try again' })).toBeVisible();
});

test('a 409 from koott-b shows its line; Try again sends again', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, {
    baseURL,
    signedIn: true,
    overrides: { [`POST ${regPath(EVENT_SLUGS.upcoming)}`]: (ctx) => ctx.raw(409, { success: false, code: 'EVENT_ENDED', message: REGISTRATION_LINES.eventEnded }) },
  });
  await page.goto(UPCOMING);
  await expect(card(page)).toHaveAttribute('data-registration', 'not-registered');
  await page.getByRole('button', { name: 'Request to join' }).click();
  await expect(card(page).getByRole('alert')).toContainText(REGISTRATION_LINES.eventEnded);
  await card(page).getByRole('button', { name: 'Try again' }).click();
  await expect.poll(() => posts(api, EVENT_SLUGS.upcoming).length).toBe(2);
});

test('the server HTML: the same with and without the session; no join link in it or the payload', async ({ request }) => {
  for (const slug of [EVENT_SLUGS.upcoming, EVENT_SLUGS.live, EVENT_SLUGS.ended, EVENT_SLUGS.cancelled]) {
    const plain = await (await request.get(`/event-details/${slug}`)).text();
    const withCookie = await (await request.get(`/event-details/${slug}`, { headers: { cookie: `${SESSION_COOKIE}=e2e-token` } })).text();
    expect(bodyOf(withCookie), slug).toBe(bodyOf(plain));
    for (const html of [plain, withCookie]) {
      expect(html, `${slug}: the join link`).not.toContain(JOIN_LINK);
      expect(html, `${slug}: the join link's name`).not.toMatch(/sessionJoinUrl|registerEventSlug/);
    }
    // The RSC payload a client navigation reads.
    const rsc = await (await request.get(`/event-details/${slug}`, { headers: { RSC: '1' } })).text();
    expect(rsc, `${slug}: the payload`).not.toContain(JOIN_LINK);
    expect(rsc, `${slug}: the payload`).not.toMatch(/sessionJoinUrl|cms_data/);
  }
  const list = await (await request.get('/event-list')).text();
  expect(list).not.toContain(JOIN_LINK);
});
