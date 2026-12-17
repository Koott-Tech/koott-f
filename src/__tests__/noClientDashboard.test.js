/**
 * Story 5.2, requirement 6: the client's /dashboard is gone. Its rules live in the
 * change sheet on the session (features/account/change); /dashboard answers one 308 to
 * /profile/sessions (next.config.mjs; the query, ?session included, rides along), and
 * no file under src/ or e2e/ links, pushes or goes to it. Staff pages called
 * …/dashboard (a path before it, as /templates/dashboard) are not this page.
 *
 * Only the journey that proves the 308 may still ask for it.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

/** A path string or template literal that is the client's /dashboard, or under it. */
const CLIENT_DASHBOARD = /[`'"]\/dashboard(?=[`'"?#/])/;

const ALLOWED = {
  'e2e/journeys/dashboard-redirect.journey.mjs': 'asks for /dashboard to prove the one 308',
};

function sourceFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return ['node_modules', '__screenshots__', 'test-results'].includes(e.name) ? [] : sourceFiles(p);
    return /\.(jsx?|tsx?|mjs|cjs)$/.test(e.name) ? [p] : [];
  });
}

const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');

test('no file under src/ or e2e/ links, pushes or goes to the client /dashboard', () => {
  const self = rel(__filename);
  const offenders = [...sourceFiles(path.join(ROOT, 'src')), ...sourceFiles(path.join(ROOT, 'e2e'))]
    .map(rel)
    .filter((f) => f !== self && !ALLOWED[f])
    .flatMap((f) => fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n')
      .map((line, i) => (CLIENT_DASHBOARD.test(line) ? `${f}:${i + 1}: ${line.trim()}` : null))
      .filter(Boolean));
  expect(offenders).toEqual([]);
});

test('staff …/dashboard paths are not matched', () => {
  expect(CLIENT_DASHBOARD.test("href: '/templates/dashboard'")).toBe(false);
  expect(CLIENT_DASHBOARD.test("router.push('/staff/dashboard')")).toBe(false);
  expect(CLIENT_DASHBOARD.test("router.push('/dashboard')")).toBe(true);
  expect(CLIENT_DASHBOARD.test('href="/dashboard?session=1"')).toBe(true);
  expect(CLIENT_DASHBOARD.test('`/dashboard/${id}`')).toBe(true);
});

test('/dashboard is one permanent redirect to /profile/sessions', () => {
  const config = fs.readFileSync(path.join(ROOT, 'next.config.mjs'), 'utf8');
  expect(config).toMatch(/\{\s*source:\s*'\/dashboard',\s*destination:\s*'\/profile\/sessions',\s*permanent:\s*true\s*\}/);
  expect(config.match(/source:\s*'\/dashboard/g)).toHaveLength(1);
});

test('the page, ClientDashboard, its preview fixtures and RescheduleModal are deleted', () => {
  ['src/app/dashboard', 'src/components/ClientDashboard.jsx', 'src/lib/dashboardPreview.js', 'src/components/RescheduleModal.jsx']
    .forEach((f) => expect([f, fs.existsSync(path.join(ROOT, f))]).toEqual([f, false]));
});

test('/dashboard leaves no live URL (it is not in the SEO URL list)', () => {
  const live = fs.readFileSync(path.join(ROOT, 'e2e/seo/live-urls.json'), 'utf8');
  expect(live).not.toMatch(/["/]dashboard["?]/);
});

test('every allowed file still exists (the list only shrinks)', () => {
  expect(Object.keys(ALLOWED).filter((f) => !fs.existsSync(path.join(ROOT, f)))).toEqual([]);
});
