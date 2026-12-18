/**
 * Story 6.3 requirement 1: one address each. /career (a copy of /jobs) and
 * /event-list (now /events) only live on as 308s in next.config.mjs; no file
 * under src/ links to either, so nobody lands on a redirect from inside Koott.
 * Tests (__tests__) may name them: they check the redirects and the SEO alias.
 */
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.join(process.cwd(), 'src');
/** A link or path string: a quote or backtick, then /career or /event-list, then its end, a slash, ? or #. */
const OLD = /['"`](\/career|\/event-list)(?=['"`/?#])/;

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return d.name === '__tests__' ? [] : files(p);
    return /\.(js|jsx|ts|tsx|mjs)$/.test(d.name) ? [p] : [];
  });
}

test('no file under src/ links to /career or /event-list', () => {
  const hits = files(SRC).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n')
    .map((line, i) => (OLD.test(line) ? `${path.relative(process.cwd(), f)}:${i + 1}: ${line.trim()}` : null))
    .filter(Boolean));
  expect(hits).toEqual([]);
});

test('the route folders are gone', () => {
  expect(fs.existsSync(path.join(SRC, 'app/career'))).toBe(false);
  expect(fs.existsSync(path.join(SRC, 'app/event-list'))).toBe(false);
});

test('next.config.mjs moves each with one permanent redirect, and /workshops straight to /events', () => {
  const text = fs.readFileSync(path.join(process.cwd(), 'next.config.mjs'), 'utf8');
  const rules = [...text.matchAll(/\{\s*source:\s*'([^']+)',\s*destination:\s*'([^']+)',\s*permanent:\s*(true|false)\s*\}/g)]
    .map(([, source, destination, permanent]) => ({ source, destination, permanent: permanent === 'true' }));
  const to = (source) => rules.filter((r) => r.source === source).map((r) => [r.destination, r.permanent]);
  expect(to('/career')).toEqual([['/jobs', true]]);
  expect(to('/career/:slug')).toEqual([['/jobs/:slug', true]]);
  expect(to('/event-list')).toEqual([['/events', true]]);
  expect(to('/workshops')).toEqual([['/events', true]]);
  // No rule sends anything on to /career or /event-list (that would be a second hop).
  expect(rules.filter((r) => /^\/(career|event-list)(\/|$)/.test(r.destination))).toEqual([]);
});
