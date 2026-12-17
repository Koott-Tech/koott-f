// Story 5.2, requirement 6 (D10): the client's old /dashboard is gone. Each way in
// answers exactly one 308 to /profile/sessions (next.config.mjs), the query riding
// along; the next hop is the page itself (200), never another redirect. This is the
// only file under e2e/ that may ask for /dashboard (src/__tests__/noClientDashboard).

import { expect, test } from '@playwright/test';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

const hop = async (request, path) => {
  const r = await request.get(path, { maxRedirects: 0 });
  return { status: r.status(), location: r.headers().location };
};

test('/dashboard is one 308 to /profile/sessions, ?session kept', async ({ request }) => {
  expect(await hop(request, '/dashboard')).toEqual({ status: 308, location: '/profile/sessions' });
  expect(await hop(request, '/dashboard?preview=paid')).toEqual({ status: 308, location: '/profile/sessions?preview=paid' });
  expect(await hop(request, '/dashboard?session=b7e1c2d4-3333-4c2d-9e03-000000000001'))
    .toEqual({ status: 308, location: '/profile/sessions?session=b7e1c2d4-3333-4c2d-9e03-000000000001' });
  expect((await request.get('/profile/sessions', { maxRedirects: 0 })).status()).toBe(200);
});

test('signed in, /dashboard lands on My sessions', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL, signedIn: true });
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/profile\/sessions$/);
  await expect(page.getByRole('heading', { name: 'My sessions', level: 1 })).toBeVisible();
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
});
