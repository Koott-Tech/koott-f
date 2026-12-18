/**
 * Story 9.2 (Phase 0 merges U3, U4, U5): one page each for Calendar sync,
 * Assessment pages and Better Parenting. The redirects' behaviour (one 308 since
 * story U1, query kept) is proven in e2e/admin-shell.spec.mjs; this pins the config.
 */
import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '..', '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const exists = (f) => fs.existsSync(path.join(ROOT, f));

test('/superadmin/assessments and /superadmin/better-parenting are one permanent redirect each to /admin', () => {
  const config = read('next.config.mjs');
  for (const [from, to] of [
    ['/superadmin/assessments', '/admin/assessments'],
    ['/superadmin/better-parenting', '/admin/better-parenting'],
  ]) {
    const entry = new RegExp(`\\{\\s*source:\\s*'${from}',\\s*destination:\\s*'${to}',\\s*permanent:\\s*true\\s*\\}`);
    expect([from, entry.test(config)]).toEqual([from, true]);
    expect(config.match(new RegExp(`source:\\s*'${from}`, 'g'))).toHaveLength(1);
  }
});

test('the superadmin wrapper pages and the old HR Calendar sync are deleted', () => {
  for (const f of [
    'src/app/superadmin/assessments',
    'src/app/superadmin/better-parenting',
    'src/components/hr/CalendarSyncPage.jsx',
  ]) expect([f, exists(f)]).toEqual([f, false]);
});

test('/hr/calendar and /admin/calendar render the same BoardUI Calendar sync', () => {
  for (const f of ['src/app/hr/calendar/page.js', 'src/app/admin/calendar/page.js']) {
    const page = read(f);
    expect([f, page.includes("from '@/components/admin/calendar/CalendarSyncPage'")]).toEqual([f, true]);
    expect([f, /<Suspense[^>]*>\s*<CalendarSyncPage \/>\s*<\/Suspense>/.test(page)]).toEqual([f, true]);
  }
  // Therapist links follow the dashboard (HR → /hr/therapists), never a fixed /admin URL.
  const page = read('src/components/admin/calendar/CalendarSyncPage.jsx');
  expect(page).toContain('useDashBase()');
  expect(page).not.toMatch(/['`]\/admin\/therapists/);
});

test('/marketing/assessments stays (the marketing role cannot open /admin)', () => {
  expect(exists('src/app/marketing/(shell)/assessments/page.js')).toBe(true);
  expect(read('next.config.mjs')).not.toMatch(/source:\s*'\/marketing\/assessments/);
});
