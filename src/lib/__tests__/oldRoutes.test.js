/**
 * One address each (story 6.3 requirement 1; decision U1, story D6.1): the old
 * addresses only live on as 308s in next.config.mjs, and no file under src/
 * links to one, so nobody lands on a redirect from inside Koott:
 *   /career              → /jobs
 *   /events              → /event-list         (koott.in's own path, D6.1)
 *   /events/<slug>       → /event-details/<slug>
 *   /therapy-agreement   → /agreement
 *   /refund-policy       → /refundpolicy
 *   /blog/<slug>         → /post/<slug>        (links take lib/blog/postHref)
 * Tests (__tests__) may name them: they check the redirects. src/lib/api holds
 * koott-b's endpoints (GET /events/...), not page links; /events/<file>.<ext>
 * is a file in public/events.
 */
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.join(process.cwd(), 'src');
/** A link or path string: a quote or backtick, then an old address, then its end, a slash, ? or #. */
const OLD = /['"`](\/career|\/therapy-agreement|\/refund-policy|\/events)(?=['"`?#]|\/(?![^'"`\s]*\.[a-z]{2,4}\b))/;
const OLD_POST = /['"`]\/blog\/\$\{/;

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return d.name === '__tests__' || p === path.join(SRC, 'lib/api') ? [] : files(p);
    return /\.(js|jsx|ts|tsx|mjs)$/.test(d.name) ? [p] : [];
  });
}

test('no file under src/ links to an old address', () => {
  const hits = files(SRC).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n')
    .map((line, i) => (OLD.test(line) || OLD_POST.test(line) ? `${path.relative(process.cwd(), f)}:${i + 1}: ${line.trim()}` : null))
    .filter(Boolean));
  expect(hits).toEqual([]);
});

test('no page is left at an old address (/career/<dashed slug> is a redirect-only route, U1)', () => {
  for (const dir of ['app/events', 'app/therapy-agreement', 'app/refund-policy', 'app/blog/[slug]']) {
    expect([dir, fs.existsSync(path.join(SRC, dir))]).toEqual([dir, false]);
  }
  const found = [];
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) { if (d.name !== '__tests__') walk(p); } else found.push(path.relative(SRC, p));
  });
  walk(path.join(SRC, 'app/career'));
  expect(found).toEqual([path.join('app', 'career', '[slug]', 'route.js')]);
});

test('next.config.mjs moves each with one permanent redirect, and no rule points at an old address', () => {
  const text = fs.readFileSync(path.join(process.cwd(), 'next.config.mjs'), 'utf8');
  const rules = [...text.matchAll(/\{\s*source:\s*'([^']+)',\s*destination:\s*'([^']+)',\s*permanent:\s*(true|false)\s*\}/g)]
    .map(([, source, destination, permanent]) => ({ source, destination, permanent: permanent === 'true' }));
  const to = (source) => rules.filter((r) => r.source === source).map((r) => [r.destination, r.permanent]);
  expect(to('/career')).toEqual([['/jobs', true]]);
  // Every slug but one with an en or em dash (those go to app/career/[slug]/route.js, U1).
  expect(to('/career/:slug((?:[^/%]|%(?![Ee]2%80%9[34]))+)')).toEqual([['/jobs/:slug', true]]);
  expect(rules.filter((r) => r.source.startsWith('/career/'))).toHaveLength(1);
  expect(to('/events')).toEqual([['/event-list', true]]);
  expect(to('/events/:slug([^/.]+)')).toEqual([['/event-details/:slug', true]]);
  expect(to('/therapy-agreement')).toEqual([['/agreement', true]]);
  expect(to('/refund-policy')).toEqual([['/refundpolicy', true]]);
  expect(to('/blog/:slug((?!categories$|page$|tags$)[^/]+)')).toEqual([['/post/:slug', true]]);
  expect(to('/workshops')).toEqual([['/event-list', true]]);
  // koott.in's own paths are served, never moved.
  for (const p of ['/event-list', '/agreement', '/refundpolicy', '/post/:slug', '/event-details/:slug']) expect(to(p)).toEqual([]);
  // No rule sends anything on to an old address (that would be a second hop).
  expect(rules.filter((r) => /^\/(career|events|therapy-agreement|refund-policy)(\/|$)/.test(r.destination))).toEqual([]);
  expect(rules.filter((r) => /^\/blog\/(?!categories\/)[^/]+$/.test(r.destination))).toEqual([]);
});
