// Criterion 9 of story 8.1: five tasks, start to end, on each address at 390 and 1280, with no
// refused request, no console error and no call to the other address's API. The steps are those
// of the journeys that already cover each task; the config picks which of their tests run here.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { startJourney } from '../journeys/support/journey.mjs';
import { mockBackend, signIn } from '../support/mockBackend.mjs';
import { bookByHand, bookingsTable } from '../support/newBooking.mjs';
import { openAs } from '../support/smoke.mjs';
import { watchAll } from './watch.mjs';
import '../journeys/reschedule.journey.mjs'; // a client moves a session
import '../journeys/finance-payouts.journey.mjs'; // finance opens the payouts, and pays
import '../blogs-editor-calls.spec.mjs'; // marketing writes and edits a post

const WHATS_NEW_VERSION = readFileSync(new URL('../../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];
const { record: POST } = JSON.parse(readFileSync(new URL('../support/fixtures/editors/blogs.json', import.meta.url), 'utf8'));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

watchAll();

// The shared steps find a day by its American name.
test.describe(() => {
test.use({ locale: 'en-US' });
test('Task: Operations books a session for a client', async ({ page, baseURL }) => {
  const today = new Date();
  const api = await mockBackend(page, { today });
  await signIn(page, 'operations');
  await page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);
  await page.goto('/operations/bookings');
  await expect(bookingsTable(page).getByText('Kiran Das')).toBeVisible();
  await bookByHand(page, api, today);
  expect(page.url().startsWith(`${baseURL}/operations/bookings`)).toBe(true);
});
});

test('Task: a therapist completes a session', async ({ page, baseURL }) => {
  const session = {
    id: 's-now', psychologist_id: 'p1', client_id: 'c1', psychologist_name: 'Ravi Rao', scheduled_date: '2026-12-08', scheduled_time: '11:00:00',
    status: 'booked', session_type: 'individual', client: { id: 'c1', first_name: 'Asha', last_name: 'Menon', user: { email: 'asha.menon@e2e.test' } },
  };
  const { api } = await startJourney(page, {
    baseURL,
    overrides: {
      'GET /psychologists/sessions': () => ({ sessions: [session] }),
      'POST /psychologists/sessions/s-now/complete': () => Object.assign(session, { status: 'completed' }),
    },
  });
  await signIn(page, 'psychologist');
  await page.goto('/psychologist/sessions');
  await page.getByRole('row', { name: /Asha Menon/ }).getByRole('button', { name: 'Finish' }).click();
  await page.getByPlaceholder('Message regarding booking, payments, or scheduling issues...').fill('Same time next week, please.');
  await page.getByRole('button', { name: 'Complete Session', exact: true }).click();
  await expect(page.getByText('Session finished successfully with summary and notes!')).toBeVisible();
  const sent = api.requests.filter((r) => r.method === 'POST' && r.path === '/psychologists/sessions/s-now/complete');
  expect(sent.map((r) => r.body.report)).toEqual([expect.stringContaining('Same time next week, please.')]);
});

test('Task: marketing edits a post and gives it a picture', async ({ browser }, testInfo) => {
  const picture = '/api/images/blog-images/made-up-reading-table.png';
  const tab = await openAs(browser, testInfo, 'marketing');
  const { page, requests } = tab;
  try {
    await page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);
    tab.setApi({
      'GET /blogs/admin': { blogs: [], pagination: { page: 1, limit: 200, total: 0 } },
      'POST /blogs/admin/upload-image': { imageUrl: picture },
      [`GET /blogs/admin/${POST.id}`]: POST,
      [`PUT /blogs/admin/${POST.id}`]: POST,
    });
    await page.goto(`/marketing/blogs/${POST.id}/edit`);
    await expect(page.getByPlaceholder('Post title', { exact: true })).toHaveValue(POST.title);
    await page.getByPlaceholder('Post title', { exact: true }).fill('Anxiety in children');
    const show = page.getByRole('button', { name: 'Show sidebar', exact: true });
    if (await show.count()) await show.click();
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.locator('main#admin-main input[type="file"]').first().setInputFiles({ name: 'reading-table.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.getByText('Image uploaded successfully').first()).toBeVisible();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page).toHaveURL(`${testInfo.project.use.baseURL}/marketing/blogs`);
    expect(requests.filter((r) => r.method === 'PUT').map((r) => [r.body.title, r.body.featured_image_url])).toEqual([['Anxiety in children', picture]]);
  } finally {
    await tab.close();
  }
});
