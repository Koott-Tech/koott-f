/** @jest-environment node */
// Story 8.1, criterion 3: a list with a mistake stops the build and names the entry.
// cases.json is for koott-b's reader too.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { assertMainAgrees, parseSites } from '../list';
import cases from './cases.json';

const LOCAL = cases.good[0].value;

test.each(cases.good.map((c) => [c.what, c.value]))('takes %s', (_, value) => {
  const sites = parseSites(value);
  expect(sites.map((s) => s.role).sort()).toEqual(['main', 'portal']);
  for (const s of sites) expect(Object.values(s).every((v) => value.includes(v))).toBe(true);
});

test.each(cases.bad.map((c) => [c.what, c.value, c.names]))('refuses %s', (_, value, names) => {
  let message = '';
  try { parseSites(value); } catch (e) { message = e.message; }
  expect(message).toMatch(/^SITE_ADDRESSES/);
  for (const name of names) expect(message).toContain(name);
});

test('not set, or blank, is one address', () => {
  for (const value of [undefined, null, '', '  \n']) expect(parseSites(value)).toEqual([]);
  expect(() => assertMainAgrees([], {})).not.toThrow();
});

test('the older settings must name the main address', () => {
  const sites = parseSites(LOCAL);
  const env = { NEXT_PUBLIC_API_URL: 'http://api.koott.localhost:5001/api', NEXT_PUBLIC_SITE_URL: 'http://www.koott.localhost:3000' };
  expect(() => assertMainAgrees(sites, env)).not.toThrow();
  expect(() => assertMainAgrees(sites, { ...env, NEXT_PUBLIC_SITE_URL: '', NEXT_PUBLIC_APP_URL: 'http://www.koott.localhost:3000/' })).not.toThrow();
  expect(() => assertMainAgrees(sites, { ...env, NEXT_PUBLIC_API_URL: 'http://api.mykoott.localhost:5001/api' })).toThrow(/NEXT_PUBLIC_API_URL .*main entry/);
  expect(() => assertMainAgrees(sites, { NEXT_PUBLIC_API_URL: env.NEXT_PUBLIC_API_URL })).toThrow(/NEXT_PUBLIC_SITE_URL/);
});

test('next.config.mjs stops on a bad list, in the words above', () => {
  const load = (env) => execFileSync(process.execPath, ['--input-type=module', '-e', "const m = await import('./next.config.mjs'); m.default('phase-production-build');"], {
    cwd: path.resolve(__dirname, '../../../..'), env: { PATH: process.env.PATH, NEXT_PUBLIC_API_URL: 'http://api.koott.localhost:5001/api', NEXT_PUBLIC_SITE_URL: 'http://www.koott.localhost:3000', ...env }, encoding: 'utf8', stdio: 'pipe',
  });
  expect(() => load({ SITE_ADDRESSES: cases.bad[0].value })).toThrow(/SITE_ADDRESSES, entry 1 \(main https:\/\/www\.one\.example/);
  expect(() => load({ SITE_ADDRESSES: LOCAL, NEXT_PUBLIC_API_URL: 'http://localhost:5001/api' })).toThrow(/NEXT_PUBLIC_API_URL/);
  expect(() => load({ SITE_ADDRESSES: LOCAL })).not.toThrow();
  expect(() => load({})).not.toThrow();
});
