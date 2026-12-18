// Story 6.3 (requirements 3 and 6): /jobs and a job's page on the 12 Dec design.
//
// The team chips filter in place and keep the choice in ?team= (All is the bare
// /jobs; an unknown value is All; a role with no team shows under All only).
// "View open roles" moves focus to the list's heading. "Don't see your role?"
// sends koott-b 6.4's general application (POST /careers/apply) in its shape;
// a job's form sends today's body to POST /careers/slug/:slug/apply, key for key.
// Both show koott-b's refusal line and keep what was typed.

import { expect, test } from '@playwright/test';
import { MOCK_ORIGIN } from '../support/mock/api.mjs';
import { E2E_REVALIDATE_SECRET } from '../support/mock/env.mjs';
import { APPLY_RATE_LIMITED } from '../support/mock/fixtures/careers.mjs';
import { scanScreen } from './support/axe.mjs';
import { startJourney, unexpectedMisses } from './support/journey.mjs';

test.describe.configure({ mode: 'serial' });

async function setSwitches(request, switches) {
  const res = await request.put(`${MOCK_ORIGIN}/__switch`, { data: switches });
  expect(res.ok()).toBe(true);
}

const roles = (page) => page.getByRole('tabpanel').getByRole('heading', { level: 3 });

test.afterEach(async ({ request }) => {
  await setSwitches(request, { careersNoTeam: false });
});

test('/jobs: the team chips filter in place and keep ?team=; View open roles focuses the list', async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL });
  await page.goto('/jobs');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Careers at Koott');
  await expect(roles(page)).toHaveCount(5);
  await scanScreen(page, 'Careers');

  await page.getByRole('button', { name: 'View open roles' }).click();
  await expect(page.getByRole('heading', { name: 'Open roles' })).toBeFocused();

  await page.getByRole('tab', { name: 'Care team' }).click();
  await expect(page).toHaveURL(/\/jobs\?team=care$/);
  await expect(roles(page)).toHaveText(['Care Team Associate, Malayalam']);
  await page.getByRole('tab', { name: 'Builders' }).click();
  await expect(page).toHaveURL(/\/jobs\?team=builders$/);
  await expect(roles(page)).toHaveText(['Performance Marketer']);
  await page.getByRole('tab', { name: 'All' }).click();
  await expect(page).toHaveURL(/\/jobs$/);
  await expect(roles(page)).toHaveCount(5);

  await page.goto('/jobs?team=clinical');
  await expect(page.getByRole('tab', { name: 'Clinical' })).toHaveAttribute('aria-selected', 'true');
  await expect(roles(page)).toHaveCount(3);
  expect(new URL(await page.locator('link[rel="canonical"]').getAttribute('href')).pathname).toBe('/jobs');

  await page.goto('/jobs?team=nonsense');
  await expect(page.getByRole('tab', { name: 'All' })).toHaveAttribute('aria-selected', 'true');
  expect(unexpectedMisses(api), 'calls the mock backend has no answer for').toEqual([]);
});

test('a role with no team shows under All only', async ({ page, baseURL, request }) => {
  await setSwitches(request, { careersNoTeam: true });
  const r = await request.post('/api/revalidate', { headers: { 'x-revalidate-secret': E2E_REVALIDATE_SECRET }, data: { tags: ['careers'] } });
  expect(r.status()).toBe(200);
  await expect.poll(async () => (await (await request.get('/jobs')).text()).includes('Operations Intern'), { timeout: 30_000 }).toBe(true);
  await startJourney(page, { baseURL });
  await page.goto('/jobs');
  await expect(roles(page)).toHaveCount(6);
  for (const team of ['Clinical', 'Care team', 'Builders']) {
    // A click that lands before the tabs hydrate does nothing (seen on Linux under
    // amd64 emulation: "All" stayed selected), so click until the tab is selected.
    const tab = page.getByRole('tab', { name: team });
    await expect(async () => {
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected', 'true', { timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
    await expect(page.getByRole('tabpanel').getByRole('heading', { name: 'Operations Intern' })).toHaveCount(0);
  }
  await setSwitches(request, { careersNoTeam: false });
  await request.post('/api/revalidate', { headers: { 'x-revalidate-secret': E2E_REVALIDATE_SECRET }, data: { tags: ['careers'] } });
  await expect.poll(async () => (await (await request.get('/jobs')).text()).includes('Operations Intern'), { timeout: 30_000 }).toBe(false);
});

test("Don't see your role? sends 6.4's general application", async ({ page, baseURL }) => {
  const { api } = await startJourney(page, { baseURL });
  await page.goto('/jobs');
  await page.getByRole('button', { name: 'Share your CV' }).click();
  const sheet = page.getByRole('dialog', { name: 'Don’t see your role?' });
  await expect(sheet).toBeVisible();
  await sheet.getByRole('button', { name: 'Send application' }).click();
  await expect(sheet.getByText('Enter your name.')).toBeVisible();
  expect(api.requests.filter((r) => r.method === 'POST' && r.path === '/careers/apply')).toHaveLength(0);

  await sheet.getByLabel('Full name').fill('Journey Applicant');
  await sheet.getByLabel('Email').fill('applicant@e2e.test');
  await sheet.getByLabel(/résumé/).fill('https://drive.example/cv');
  await scanScreen(page, 'Careers · general application');
  await sheet.getByRole('button', { name: 'Send application' }).click();
  await expect(sheet.getByRole('status')).toContainText('Thank you — we have your application.');
  const calls = api.requests.filter((r) => r.method === 'POST' && r.path === '/careers/apply');
  expect(calls).toHaveLength(1);
  expect(calls[0].body).toEqual({ name: 'Journey Applicant', email: 'applicant@e2e.test', resume_url: 'https://drive.example/cv' });
});

test("a job's form sends today's body; a 429 shows koott-b's line and keeps what was typed", async ({ page, baseURL }) => {
  const slug = 'e2e-consultant-psychologist';
  let tries = 0;
  const { api } = await startJourney(page, {
    baseURL,
    overrides: {
      [`POST /careers/slug/${slug}/apply`]: (ctx) => (tries++ === 0
        ? ctx.raw(429, { success: false, message: APPLY_RATE_LIMITED })
        : ctx.raw(201, { success: true, data: { received: true } })),
    },
  });
  await page.goto(`/jobs/${slug}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Consultant Psychologist');
  await scanScreen(page, 'Job');
  await page.getByRole('button', { name: 'Apply for this role' }).click();
  const sheet = page.getByRole('dialog', { name: 'Apply — Consultant Psychologist' });
  await sheet.getByLabel('Full name').fill('Journey Applicant');
  await sheet.getByLabel('Email').fill('applicant@e2e.test');
  await sheet.getByLabel('Phone').fill('9000000003');

  await sheet.getByRole('button', { name: 'Send application' }).click();
  await expect(sheet.getByRole('alert')).toContainText(APPLY_RATE_LIMITED);
  await expect(sheet.getByLabel('Full name')).toHaveValue('Journey Applicant');

  await sheet.getByRole('button', { name: 'Send application' }).click();
  await expect(sheet.getByRole('status')).toContainText('Thank you — we have your application.');
  const calls = api.requests.filter((r) => r.method === 'POST' && r.path === `/careers/slug/${slug}/apply`);
  expect(calls).toHaveLength(2);
  const body = calls.at(-1).body;
  expect(Object.keys(body)).toEqual(['name', 'email', 'phone', 'resume_url', 'linkedin_url', 'cover_note']);
  expect(body).toEqual({ name: 'Journey Applicant', email: 'applicant@e2e.test', phone: '9000000003', resume_url: '', linkedin_url: '', cover_note: '' });
});
