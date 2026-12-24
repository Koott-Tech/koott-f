/** @jest-environment node */
// Story 1.3: the rules `npm run check:image` applies to every file of a built image.
// rules.mjs is ESM and reads addresses.json beside itself; Node runs it here.
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(__dirname, '../..');
const run = (expression) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e',
  `const r = await import('./scripts/image-check/rules.mjs'); console.log(JSON.stringify(${expression}));`], { cwd: root, encoding: 'utf8' }));

it('refuses settings, keys, tests and anything beside the server\'s own files', () => {
  const bad = ['app/.env', 'app/.env.local', 'app/.next/.env.production', 'app/.git/config', 'root/.npmrc', 'app/key.pem',
    'app/src/lib/geo.js', 'app/next.config.mjs', 'app/e2e/x.js', 'app/.next/server/x.test.js', 'app/node_modules/@vercel/analytics/index.js'];
  const good = ['app/server.js', 'app/package.json', 'app/.next/BUILD_ID', 'app/public/logo.png', 'app/src/lib/pagesInMemory.js', 'app/src/lib/cleanPages.js', 'app/src/lib/withoutVisitor.js', 'app/node_modules/next/package.json',
    'usr/local/bin/node', 'usr/local/lib/node_modules/npm/.npmrc'];
  expect(run(`${JSON.stringify([...bad, ...good])}.map(r.badFile)`)).toEqual([...bad.map(() => true), ...good.map(() => false)]);
});

it('names a secret by its kind, and lets a public key given at build through', () => {
  const key = ['rzp', 'test', 'madeUpValue123'].join('_');
  const token = ['eyJ', 'a'.repeat(20), '.eyJ', 'b'.repeat(20), '.', 'c'.repeat(20)].join('');
  expect(run(`[r.secretsIn(${JSON.stringify(`x="${key}"`)}), r.secretsIn(${JSON.stringify(`x="${key}"`)}, ['${key}']), r.secretsIn('t=${token}'), r.secretsIn('nothing')]`))
    .toEqual([['Razorpay key'], [], ['signed token'], []]);
});

it('finds an address nobody gave: another API, a Supabase project, a port on this machine', () => {
  const text = 'a("https://www.koott.in/x"),b("https://api.other.test/api"),c("https://abcdefghijklmnopqrst.supabase.co/storage"),d("http://localhost:5001/api"),e("wss://api.given.test")';
  expect(run(`r.unknownAddresses(${JSON.stringify(text)}, r.givenAddresses(['https://api.given.test/api', 'not an address']))`))
    .toEqual(['api.other.test', 'abcdefghijklmnopqrst.supabase.co', 'localhost:5001']);
});

it('finds Vercel\'s own services', () => {
  expect(run("['https://va.vercel-scripts.com/v1/script.js', '/_vercel/insights/script.js', 'https://nextjs.org/docs'].map(r.vercelIn)")).toEqual([true, true, false]);
});
