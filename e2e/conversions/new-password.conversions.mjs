// Story 5.10: "New password…" on Clients, Therapists and People, as an admin and as HR, on
// this suite's build: PostHog goes to a stand-in on this machine, with everything its
// settings can switch on. The password is on the screen once and nowhere else.
// PICTURES=<folder> keeps a picture of the menu, the question and the password.

import fs from 'node:fs';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { FIXED_NOW_MS } from '../support/mock/clock.mjs';
import { signIn } from '../support/mockBackend.mjs';
import { settled } from '../journeys/support/axe.mjs';
import { startJourney } from '../journeys/support/journey.mjs';
import { THERAPISTS } from '../support/mock/fixtures/therapists.mjs';
import { posthogLog } from './posthog-stub.mjs';
import { stubVendors } from './vendor-stubs.mjs';

const MADE = 'Made-up-Pa55!';
const JOSEPH = THERAPISTS.find((t) => t.first_name === 'Joseph');
const WHATS_NEW_VERSION = fs.readFileSync(new URL('../../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];
const CLIENTS = { users: [{ id: 'u-c1', client_id: 'c1', email: 'asha@example.test', role: 'client', created_at: '2026-01-05T10:00:00Z', name: 'Asha Menon', profile: { first_name: 'Asha', last_name: 'Menon' } }], pagination: { total: 1, page: 1, limit: 50 } };
const PEOPLE = { people: [{ key: 'user:u-anu', id: 'u-anu', type: 'user', name: 'Anu Joseph', email: 'anu@example.test', role: 'operations', roleLabel: 'Operations', active: true, teams: [] }], teams: [], roles: [{ value: 'operations', label: 'Operations' }] };

const CASES = [
  { who: 'admin', page: '/admin/users', name: 'Asha Menon', post: '/admin/users/u-c1/new-password', width: 1280 },
  { who: 'admin', page: '/admin/therapists', name: 'Joseph Kurian', post: `/admin/psychologists/${JOSEPH.id}/new-password`, width: 1280 },
  { who: 'hr', page: '/hr', name: 'Anu Joseph', post: '/people/user/u-anu/new-password', width: 390 },
  { who: 'hr', page: '/hr/therapists', name: 'Joseph Kurian', post: `/people/psychologist/${JOSEPH.id}/new-password`, width: 390 },
];

test.use({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Newpass/1' }); // the last word tells this test's PostHog requests

for (const c of CASES) {
  test(`${c.who} on ${c.page}: asked, shown once, in no other place`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width: c.width, height: 844 });
    await posthogLog.clear();
    const logged = [];
    const requests = [];
    page.on('console', (m) => logged.push(m.text()));
    page.on('request', (r) => requests.push(`${r.method()} ${r.url()}\n${r.postData() || ''}`));
    const made = (ctx) => ctx.raw(200, { success: true, data: { tempPassword: MADE, email: 'someone@example.test' } });
    const { api } = await startJourney(page, { baseURL, overrides: { 'GET /admin/users': CLIENTS, 'GET /people': PEOPLE, [`POST ${c.post}`]: made } });
    const vendors = await stubVendors(page);
    await page.route(/\/posthog\/e\/(\?|$)/, (route) => route.continue({ url: route.request().url().replace('/posthog/e/', '/posthog/e') }));
    await signIn(page, c.who);
    await page.addInitScript(({ at, seen }) => {
      Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
      Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined });
      localStorage.setItem('koott_consent', JSON.stringify({ analytics: true, advertising: true, version: 'v2', at }));
      localStorage.setItem('koott.admin.whatsNew.intro', seen);
    }, { at: FIXED_NOW_MS, seen: WHATS_NEW_VERSION });
    const picture = async (name) => {
      await settled(page);
      if (process.env.PICTURES) await page.screenshot({ path: `${process.env.PICTURES}/staff-${name}-${c.who}${c.page.replaceAll('/', '-')}-${c.width}.png` });
    };
    const posts = () => api.requests.filter((r) => r.path.endsWith('/new-password'));

    await page.goto(c.page);
    const item = page.getByRole('button', { name: 'New password…' });
    // As in admin-bookings.spec: the table drawn again (its data arrived) closes an open menu.
    await expect(async () => {
      if (!(await item.isVisible())) await page.getByRole('button', { name: `More actions for ${c.name}` }).click();
      await expect(item).toBeVisible({ timeout: 1000 });
      await settled(page);
      await expect(item).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 30_000 });
    await picture('1-menu');
    await item.click();
    const question = page.getByRole('alertdialog', { name: `New password for ${c.name}?` });
    await expect(question).toContainText('The old password stops working, and they are signed out everywhere.');
    await picture('2-question');
    expect(posts()).toEqual([]);
    await question.getByRole('button', { name: 'New password' }).dblclick();
    const shown = page.getByRole('dialog', { name: 'Temporary password' });
    await expect(shown.getByRole('textbox')).toHaveValue(MADE);
    await picture('3-password');
    const { violations } = await new AxeBuilder({ page }).include('[role="dialog"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(violations.filter((v) => v.impact === 'critical')).toEqual([]);
    // Click in and around the field, as somebody copying it would.
    await shown.getByRole('textbox').click();
    await shown.getByRole('button', { name: 'Copy' }).click();
    await page.waitForTimeout(3000);
    const left = await page.evaluate(() => JSON.stringify([window.location.href, history.state, document.cookie, { ...localStorage }, { ...sessionStorage }]));
    expect(posts().map((r) => [r.method, r.path])).toEqual([['POST', c.post]]);

    await shown.getByRole('button', { name: 'Done' }).click();
    await expect(shown).toHaveCount(0);
    expect(await page.content()).not.toContain(MADE);
    await page.evaluate(() => { window.dispatchEvent(new Event('pagehide')); });
    await page.waitForTimeout(1500);

    const posthog = await posthogLog.requests();
    expect(posthog.some((r) => r.headers['user-agent']?.includes('Newpass'))).toBe(true);
    const heard = [left, JSON.stringify(await context.cookies()), logged, requests, posthog.map((r) => r.text), vendors.log.map((r) => r.text)].flat().join('\n');
    expect(heard).not.toContain(MADE);
  });
}
