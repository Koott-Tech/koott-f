// Story 16.1, requirement 3: the one shell adds no call. The mock backend counts
// the browser's requests while each staff role opens its dashboard home and its
// Tasks page, and an admin opens /admin and /hr. /api/admin/* allows 100 requests
// per 15 minutes per person (koott-b), so:
//   - finance, hr, operations, staff, psychologist and marketing make no
//     /api/admin/* call from the shell: no nav counts, no inbox (bell), no record
//     search (⌘K lists "Go to" pages only), as marketing before 16.1;
//   - an admin's /admin polls nav counts once, as before; on /hr the shell makes no
//     /api/admin call at all (the old HR frame made none);
//   - every call each screen makes is pinned below (CALLS): the page's own, plus
//     the shell's GET /auth/profile (sign-in check) and GET /tasks (task dock).

import { expect, test } from '@playwright/test';
import { signIn } from '../support/mockBackend.mjs';
import { startJourney } from './support/journey.mjs';

/** The shell's own /api/admin endpoints (useNavCounts, AdminInbox, the ⌘K record search). */
const SHELL_ADMIN = /^\/admin\/(nav-counts|inbox|search)\b/;

const VISITS = [
  { role: 'finance', pages: ['/finance', '/finance/tasks'] },
  { role: 'hr', pages: ['/hr', '/hr/tasks'] },
  { role: 'operations', pages: ['/operations', '/operations/tasks'] },
  { role: 'staff', pages: ['/staff', '/staff/training'] },
  { role: 'psychologist', pages: ['/psychologist', '/psychologist/tasks'] },
  { role: 'marketing', pages: ['/marketing', '/marketing/tasks'] },
];

// Every call per screen, page's and shell's: the shell's are GET /auth/profile
// (AuthContext), GET /tasks/notifications and GET /tasks/people (the task dock,
// in every old frame too) and GET /refunds/count (Operations' refund button, as
// in its old frame). The rest are the pages' own (HR's People page reads
// /admin/views and Operations' Today /admin/sessions/all, as before 16.1).
const SHELL = ['GET /auth/profile', 'GET /tasks/notifications', 'GET /tasks/people'];
const CALLS = {
  finance: {
    '/finance': [...SHELL, 'GET /finance/dashboard', 'GET /finance/forecast', 'GET /finance/razorpay-settlements/summary'],
    '/finance/tasks': [...SHELL, 'GET /tasks'],
  },
  hr: {
    '/hr': [...SHELL, 'GET /admin/views', 'GET /people'],
    '/hr/tasks': [...SHELL, 'GET /tasks'],
  },
  operations: {
    '/operations': [...SHELL, 'GET /admin/sessions/all', 'GET /leads', 'GET /refunds/count', 'GET /tasks'],
    '/operations/tasks': [...SHELL, 'GET /refunds/count', 'GET /tasks'],
  },
  staff: {
    '/staff': [...SHELL, 'GET /tasks'],
    '/staff/training': [...SHELL, 'GET /training'],
  },
  psychologist: {
    '/psychologist': [...SHELL, 'GET /psychologists/sessions'],
    '/psychologist/tasks': [...SHELL, 'GET /tasks'],
  },
  marketing: {
    '/marketing': [...SHELL, 'GET /marketing/meta'],
    '/marketing/tasks': [...SHELL, 'GET /tasks'],
  },
};
const sorted = (list) => [...list].sort();

const settle = async (page) => {
  await expect(page.locator('main#admin-main')).toBeVisible();
  // The shell is ready (access allowed) once it draws the Search button; its ⌘K /
  // Ctrl+K listener is attached in the effect after that render. Without this the
  // first press can land before the listener on a slow machine (linux amd64).
  await expect(page.getByRole('button', { name: 'Search' }).and(page.locator('[aria-keyshortcuts]')).first()).toBeVisible();
  await page.evaluate(() => new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(resolve)); }));
  await page.waitForLoadState('networkidle').catch(() => {});
};

for (const { role, pages } of VISITS) {
  test(`${role}: home and one page, no /api/admin call from the shell`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const { api } = await startJourney(page, { baseURL });
    await signIn(page, role);
    const seen = {};
    for (const path of pages) {
      const from = api.requests.length;
      await page.goto(path);
      await settle(page);
      // ⌘K: the palette opens with "Go to" pages and asks nothing.
      await page.keyboard.press('ControlOrMeta+k');
      const palette = page.getByRole('dialog');
      await expect(palette).toBeVisible();
      await page.keyboard.type('ta');
      await page.waitForTimeout(600);
      await page.keyboard.press('Escape');
      seen[path] = [...new Set(api.requests.slice(from).map((r) => `${r.method} ${r.path}`))].sort();
    }
    const admin = api.requests.filter((r) => SHELL_ADMIN.test(r.path));
    expect(admin, 'no /api/admin call from the shell').toEqual([]);
    for (const path of pages) expect(seen[path], `${path}: every call`).toEqual(sorted(CALLS[role][path]));
  });
}

test('admin: /admin polls nav counts once, as before; /hr makes no shell /api/admin call', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const { api } = await startJourney(page, { baseURL });
  await signIn(page, 'admin');
  await page.goto('/admin');
  await settle(page);
  const onAdmin = api.requests.filter((r) => SHELL_ADMIN.test(r.path)).map((r) => `${r.method} ${r.path}`);
  expect(onAdmin).toEqual(['GET /admin/nav-counts']);
  const from = api.requests.length;
  await page.goto('/hr');
  await settle(page);
  const onHr = api.requests.slice(from);
  expect(onHr.filter((r) => SHELL_ADMIN.test(r.path)), 'no shell /api/admin call on /hr').toEqual([]);
  // The People page's own calls; the task dock's people list came with /admin.
  expect([...new Set(onHr.map((r) => `${r.method} ${r.path}`))].sort())
    .toEqual(sorted(['GET /admin/views', 'GET /auth/profile', 'GET /people', 'GET /tasks/notifications']));
});
