/** @jest-environment node */
// Story 1.3: the stack of containers on this Mac (deploy/local-stack) keeps to itself.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(__dirname, '../..');
const folder = path.join(root, 'deploy/local-stack');
const read = (name) => fs.readFileSync(path.join(folder, name), 'utf8');
const run = (expression) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e',
  `import fs from 'node:fs'; const s = await import('./deploy/local-stack/settings.mjs'); const example = fs.readFileSync('deploy/local-stack/settings.example', 'utf8'); console.log(JSON.stringify(${expression}));`], { cwd: root, encoding: 'utf8' }));
const compose = read('compose.yaml');
/** The text of one service, from its name to the next one. */
const service = (name) => new RegExp(`^  ${name}:\\n((?:    .*\\n|\\n|  #.*\\n)+)`, 'm').exec(compose)[1];

it('every first start makes secrets of its own, and a second start keeps them', () => {
  const [a, b, again] = run('((a) => [a, s.newSettings(example), s.newSettings(example, a)])(s.newSettings(example))');
  expect(/=</.test(a)).toBe(false);
  expect(again).toBe(a);
  const secrets = (t) => [...t.matchAll(/^([A-Z_]+)=([0-9a-f]{48})$/gm)].map((m) => m[2]);
  expect(secrets(a).length).toBe([...read('settings.example').matchAll(/=<made up>$/gm)].length);
  expect(new Set([...secrets(a), ...secrets(b)]).size).toBe(secrets(a).length * 2);
});

it('a setting added to the example later is filled in, and a changed port stays', () => {
  const [port, added] = run(`((t) => [t.SITE_PORT, t.JWT_SECRET])(s.readSettings(s.newSettings(example, 'SITE_PORT=4100\\nPGRST_JWT_SECRET=abc')))`);
  expect(port).toBe('4100');
  expect(added).toMatch(/^[0-9a-f]{48}$/);
});

it('compose names no setting the example lacks', () => {
  const known = Object.keys(run('s.readSettings(example)'));
  const used = [...new Set([...compose.matchAll(/\$\{([A-Z_]+)/g)].map((m) => m[1]))].filter((n) => n !== 'KOOTT_B');
  expect(used.filter((n) => !known.includes(n))).toEqual([]);
});

it('only `outside` has a way out and ports, and those are on 127.0.0.1', () => {
  expect(compose).toMatch(/^ {2}inside: \{ internal: true \}$/m);
  for (const name of ['db', 'rest', 'api', 'worker', 'site', 'bootstrap', 'migrate', 'listing', 'sample']) {
    expect(service(name)).not.toMatch(/ports:|networks:|network_mode|extra_hosts/);
  }
  const ports = [...service('outside').matchAll(/^ {6}- "(.*:\d+)"$/gm)].map((m) => m[1]);
  expect(ports).toHaveLength(3);
  expect(ports.filter((p) => !p.startsWith('127.0.0.1:'))).toEqual([]);
});

it('every container has a read-only disk and a memory limit', () => {
  expect(/^x-limits: &limits\n((?: {2}.*\n)+)/m.exec(compose)[1]).toContain('read_only: true');
  for (const name of ['db', 'rest', 'api', 'worker', 'site', 'outside', 'bootstrap', 'migrate', 'listing', 'sample']) {
    expect(service(name)).toMatch(/<<: \*(limits|koott-b)\n/);
    expect(service(name)).toMatch(/mem_limit: /);
  }
});
