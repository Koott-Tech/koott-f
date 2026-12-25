/** @jest-environment node */
// Story 8.3, criterion 7: the site shows no picture, video or sound from Wix or Supabase. This
// reads the code, the picture settings and the security policy, and names the file and line.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');
const OUTSIDE = /(?:wixstatic|wixmp|parastorage)(?:\\?\.)com|wix:(?:image|video|audio):|[\w*-]+\.supabase\.(?:co|in)\b|\/storage\/v1\/(?:object|render)\//i;

/** Where such an address may stand, and why. Tests may too. */
const ALLOWED = {
  'src/lib/sitePictures.js': 'turns an address staff saved before the move into our copy\'s',
  'src/lib/urlNormalizer.js': 'turns a stored Supabase address into /api/images',
};
const isTest = (file) => /(^|\/)__(tests|fixtures|snapshots)__\/|\.test\.\w+$/.test(file);

/** "file:line" of every outside address in a text. */
const find = (file, text) => text.split('\n').flatMap((line, i) => (OUTSIDE.test(line) ? [`${file}:${i + 1}`] : []));

const files = (dir) => fs.readdirSync(path.join(ROOT, dir), { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile() && /\.(m?[jt]sx?|json|css|html|svg|xml|txt|webmanifest)$/.test(d.name))
  .map((d) => path.relative(ROOT, path.join(d.parentPath, d.name)));
const SEARCHED = [...files('src'), ...files('public'), ...files('scripts'), 'next.config.mjs', 'Dockerfile'].filter((f) => !isTest(f));
const found = SEARCHED.flatMap((f) => find(f, fs.readFileSync(path.join(ROOT, f), 'utf8')));
const fileOf = (hit) => hit.replace(/:\d+$/, '');

it('no Wix address and no Supabase file address in the code or the picture settings', () => {
  expect(SEARCHED.length).toBeGreaterThan(1000);
  expect(found.filter((hit) => !ALLOWED[fileOf(hit)])).toEqual([]);
});

it('each allowed place still needs to be one (delete its line once it does not)', () => {
  expect([...new Set(found.map(fileOf))].filter((f) => ALLOWED[f]).sort()).toEqual(Object.keys(ALLOWED).sort());
});

it('names the file and the line of an address that comes back', () => {
  const text = (address) => `const a = 1;\nconst b = '${address}';\n`;
  for (const address of [
    'https://static.wixstatic.com/media/a~mv2.png', 'https://video.wixstatic.com/video/a.mp4', 'static\\.wixstatic\\.com', 'wix:image://v1/a.png',
    'https://abcdefghijklmnopqrst.supabase.co/storage/v1/object/public/x/a.png', '**.supabase.co', '/storage/v1/object/sign/x/a.png',
  ]) expect(find('src/x.js', text(address))).toEqual(['src/x.js:2']);
  expect(find('src/x.js', text('/api/images/static-files/site/a-mv2.png'))).toEqual([]);
});

it('neither the built picture hosts nor the policy for pictures, video and sound has one', () => {
  const { hosts, csp } = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e',
    `const c = (await import('./next.config.mjs')).default('phase-production-build');
     const all = (await c.headers()).flatMap((h) => h.headers);
     console.log(JSON.stringify({ hosts: c.images.remotePatterns, csp: all.find((h) => h.key.startsWith('Content-Security-Policy')).value }));`], {
    cwd: ROOT,
    env: { PATH: process.env.PATH, NODE_ENV: 'production', NEXT_PUBLIC_API_URL: 'https://api.koott.test/api', NEXT_PUBLIC_SUPABASE_URL: 'https://project.supabase.co' },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }));
  expect(JSON.stringify(hosts)).not.toMatch(OUTSIDE);
  const policy = csp.split('; ');
  // Google sign-in through Supabase calls it (connect-src); nothing is shown from it.
  expect(policy.filter((d) => OUTSIDE.test(d)).map((d) => d.split(' ')[0])).toEqual(['connect-src']);
  expect(csp).not.toMatch(/wix/i);
});
