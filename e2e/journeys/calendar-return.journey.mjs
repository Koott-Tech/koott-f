// A therapist comes back from Google with their calendar (stories 10.1, 4.1): the one-time code
// and the state leave the address at once and go into the one request to koott-b, nowhere else.

import { expect, test } from '@playwright/test';
import { CALENDAR_STATE } from '../support/mock/fixtures/googleCalendar.mjs';
import { signIn } from '../support/mockBackend.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const CODE = '4/made-up-calendar-code';
const RETURN = '/auth/google-calendar/callback';
const BACK = `${RETURN}?${new URLSearchParams({ state: CALENDAR_STATE, code: CODE, scope: 'calendar' })}`;
const connects = (api) => api.requests.filter((r) => r.path === '/psychologists/google-calendar/connect').map((r) => r.body);

/** Every request but the way back itself: its address, headers and body, as plain text. */
function listen(page) {
  const seen = [];
  page.on('request', (r) => {
    if (r.isNavigationRequest() && r.url().includes(RETURN)) return;
    seen.push(r.allHeaders().catch(() => r.headers()).then((h) => ({ url: r.url(), text: decodeURIComponent([r.url(), JSON.stringify(h), r.postData() || ''].join('\n').replace(/%(?![0-9a-f]{2})/gi, '%25')) })));
  });
  return () => Promise.all(seen);
}

test('a therapist connects their calendar: the code goes to koott-b once and to nobody else', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL });
  await signIn(page, 'psychologist');
  const requests = listen(page);
  await page.goto(BACK);
  await expect(page.getByRole('heading', { name: 'Successfully Connected!' })).toBeVisible();
  await expect(page).toHaveURL(`${baseURL}${RETURN}`);
  await expect(page).toHaveURL(`${baseURL}/psychologist/settings`);
  expect(connects(api)).toEqual([{ code: CODE, state: CALENDAR_STATE, redirect_uri: `${baseURL}${RETURN}` }]);
  const told = (await requests()).filter((r) => r.text.includes(CODE) || r.text.includes(CALENDAR_STATE));
  expect(told.map((r) => new URL(r.url).pathname)).toEqual(['/api/psychologists/google-calendar/connect']);
  // The settings, which open next, are not this journey's.
  expect(unexpectedMisses(api, ['GET '])).toEqual([]);
  expect(api.cspViolations).toEqual([]);
});

test('nobody is signed in: the page waits, and the code is not left in the address', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL });
  const requests = listen(page);
  await page.goto(BACK);
  await expect(page.getByRole('heading', { name: 'Connecting Google Calendar...' })).toBeVisible();
  await expect(page).toHaveURL(`${baseURL}${RETURN}`);
  await page.waitForTimeout(1000);
  expect(connects(api)).toEqual([]);
  expect((await requests()).filter((r) => r.text.includes(CODE)).map((r) => r.url)).toEqual([]);
  // Nothing on the page, or in what it keeps, has it; and nothing on `window` hands it over any more.
  const kept = await page.evaluate(() => ({
    text: JSON.stringify([document.documentElement.outerHTML, { ...localStorage }, { ...sessionStorage }, document.cookie, history.state]),
    ours: Object.getOwnPropertyNames(window).filter((k) => /koottTake/i.test(k)),
  }));
  expect(kept.text).not.toContain('made-up-calendar-code');
  expect(kept.ours).toEqual([]);
});
