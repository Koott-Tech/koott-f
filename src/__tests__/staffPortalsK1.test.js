/**
 * Story 16.1 (K1; PG-07): the superadmin's Finance and Psychologist pages are the
 * portals' own. The 19 /superadmin re-export pages are gone, and each old path is
 * one permanent redirect to the portal's page (query kept; a 307 until story U1
 * made it a 308 under the 18 Dec URL rule). The redirects' behaviour (one 308, query kept) is proven in e2e/admin-shell.spec.mjs; this pins
 * the config and the files.
 */
import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '..', '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const exists = (f) => fs.existsSync(path.join(ROOT, f));

test('/superadmin/finance/* and /superadmin/psychologist/* are one 308 each to the portal page', () => {
  const config = read('next.config.mjs');
  for (const portal of ['finance', 'psychologist']) {
    const from = `/superadmin/${portal}/:path*`;
    const entry = new RegExp(`\\{\\s*source:\\s*'${from.replace(/[*]/g, '\\*')}',\\s*destination:\\s*'/${portal}/:path\\*',\\s*permanent:\\s*true\\s*\\}`);
    expect([from, entry.test(config)]).toEqual([from, true]);
    expect(config.match(new RegExp(`source:\\s*'/superadmin/${portal}`, 'g'))).toHaveLength(1);
  }
});

test('no page is left under /superadmin: only its layout and error screen (and the not-found screen)', () => {
  expect(exists('src/app/superadmin/finance')).toBe(false);
  expect(exists('src/app/superadmin/psychologist')).toBe(false);
  const pages = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const f = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(f);
      else if (/^page\.(js|jsx|tsx?)$/.test(e.name)) pages.push(f);
    }
  };
  walk('src/app/superadmin');
  // A catch-all that only calls notFound() (the portal's not-found screen) is allowed.
  for (const f of pages) expect([f, /\[\.\.\.\w+\]\/page\.js$/.test(f)]).toEqual([f, true]);
});

test('the portal pages the 19 re-exported still exist', () => {
  for (const p of ['', 'targets', 'sessions', 'payouts', 'doctors', 'groups', 'expenses', 'income', 'profit-loss', 'balance-sheet', 'assets', 'tds']) {
    expect([p, exists(`src/app/finance/${p}/page.js`.replace('//', '/'))]).toEqual([p, true]);
  }
  for (const p of ['', 'sessions', 'assessments', 'availability', 'messages', 'notifications', 'settings']) {
    expect([p, exists(`src/app/psychologist/${p}/page.js`.replace('//', '/'))]).toEqual([p, true]);
  }
});
