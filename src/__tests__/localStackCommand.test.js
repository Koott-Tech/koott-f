/** @jest-environment node */
// Story 1.3: `npm run stack` against a made-up docker (nothing real is started or removed): the
// shell's variables do not count, a busy port is noticed, and only this stack's images are deleted.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const FOLDER = path.resolve(__dirname, '../../deploy/local-stack');
const [SITE, API] = ['koott-f-image:whole-local', 'koott-b-image:whole-local'];

// A docker that knows images (id -> names) and this stack's containers, and writes down each call.
const DOCKER = `#!${process.execPath}
const fs = require('fs');
const args = process.argv.slice(2);
const file = process.env.MADE_UP_DOCKER;
const w = JSON.parse(fs.readFileSync(file, 'utf8'));
w.calls.push(args.join(' '));
if (args[0] === 'compose') w.env = process.env;
const idOf = (x) => w.images[x] ? x : Object.keys(w.images).find((i) => w.images[i].includes(x));
const [a, b] = args;
const last = args.at(-1);
let [code, out] = [0, ''];
if (a === 'image' && b === 'inspect') { const id = idOf(last); if (!id) code = 1; else out = args.includes('{{.Id}}') ? id : String(w.images[id].length); }
if (a === 'image' && b === 'rm') {
  const id = idOf(last);
  if (!id || w.stuck.includes(id) || w.containers.some((c) => c.image === id)) code = 1;
  else { w.images[id] = w.images[id].filter((n) => n !== last); if (!w.images[id].length) delete w.images[id]; }
}
if (a === 'build') {
  const tag = args[args.indexOf('--tag') + 1];
  if (w.failing.includes(tag)) code = 1;
  else { const old = idOf(tag); if (old) w.images[old] = w.images[old].filter((n) => n !== tag); w.images['new-' + tag] = [tag]; }
}
if (a === 'ps') out = w.containers.map((c, i) => 'c' + i).join('\\n');
if (a === 'inspect') { const c = w.containers[last.slice(1)]; out = c.image + ' ' + c.name; }
if (a === 'compose' && args.includes('down')) w.containers = [];
if (a === 'compose' && args.includes('up') && last === '180') w.containers = [${JSON.stringify(SITE)}, ${JSON.stringify(API)}].map((name) => ({ name, image: idOf(name) }));
fs.writeFileSync(file, JSON.stringify(w));
if (code) process.stderr.write('made-up docker says no');
process.stdout.write(out);
process.exit(code);
`;

let dir;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'koott-stack-'));
  const here = path.join(dir, 'site/deploy/local-stack');
  fs.mkdirSync(here, { recursive: true });
  for (const f of ['stack.mjs', 'settings.mjs', 'settings.example', 'compose.yaml']) fs.copyFileSync(path.join(FOLDER, f), path.join(here, f));
  fs.writeFileSync(path.join(here, '.env'), 'SITE_PORT=0\nAPI_PORT=0\nOUTSIDE_PORT=0\n'); // 0: any free one
  for (const f of ['tls-key.pem', 'tls-cert.pem']) fs.writeFileSync(path.join(here, f), 'made up');
  fs.mkdirSync(path.join(dir, 'koott-b/deploy/local-aws'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'koott-b/deploy/local-aws/flowStandIns.js'), '');
  fs.mkdirSync(path.join(dir, 'bin'));
  fs.writeFileSync(path.join(dir, 'bin/docker'), DOCKER, { mode: 0o755 });
  fs.writeFileSync(path.join(dir, 'bin/git'), '#!/bin/sh\ncase "$*" in *rev-parse*) echo abcdef0123;; esac\n', { mode: 0o755 });
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const file = (name) => path.join(dir, 'site/deploy/local-stack', name);
function stack(action, world = {}, env = {}) {
  const state = path.join(dir, 'docker.json');
  fs.writeFileSync(state, JSON.stringify({ images: {}, containers: [], stuck: [], failing: [], calls: [], ...world }));
  const r = spawnSync(process.execPath, [file('stack.mjs'), action], { encoding: 'utf8', env: { ...process.env, ...env, KOOTT_B: path.join(dir, 'koott-b'), PATH: `${dir}/bin:/usr/bin:/bin`, MADE_UP_DOCKER: state } });
  return { code: r.status, said: r.stdout + r.stderr, ...JSON.parse(fs.readFileSync(state, 'utf8')) };
}
const running = [{ name: SITE, image: 'old-site' }, { name: API, image: 'old-api' }];

it("the shell's variables of the stack's settings and Compose's own do not reach docker", () => {
  const r = stack('stop', {}, { JWT_SECRET: 'from the shell', RAZORPAY_KEY_SECRET: 'from the shell', SITE_PORT: '1', COMPOSE_FILE: '/elsewhere.yaml', COMPOSE_PROJECT_NAME: 'elsewhere', OTHER: 'stays' });
  expect(r.code).toBe(0);
  expect(r.env).toMatchObject({ OTHER: 'stays', KOOTT_B: path.join(dir, 'koott-b') });
  const example = fs.readFileSync(file('settings.example'), 'utf8');
  const names = [...example.matchAll(/^([A-Z_]+)=/gm)].map((m) => m[1]);
  expect(names).toEqual(expect.arrayContaining(['JWT_SECRET', 'RAZORPAY_KEY_SECRET', 'SITE_PORT']));
  expect(Object.keys(r.env).filter((n) => names.includes(n) || n.startsWith('COMPOSE_'))).toEqual([]);
});

it('a start deletes the images it replaced, but none that has another name', () => {
  const r = stack('start', { images: { 'old-site': [SITE], 'old-api': [API, 'somebody:else'] }, containers: running });
  expect(r.said).toContain('All healthy');
  expect(r.code).toBe(0);
  expect(r.images).toEqual({ [`new-${SITE}`]: [SITE], [`new-${API}`]: [API], 'old-api': ['somebody:else'] });
});

it('a start that fails after a build deletes the replaced image too', () => {
  const r = stack('start', { images: { 'old-api': [API], 'old-site': [SITE] }, failing: [SITE] });
  expect(r.code).toBe(1);
  expect(r.said).toContain('Building the site failed');
  expect(r.images).toEqual({ [`new-${API}`]: [API], 'old-site': [SITE] });
});

it('a replaced image the old containers still use goes with the next start', () => {
  const failed = stack('start', { images: { 'old-api': [API], 'old-site': [SITE] }, containers: running, failing: [SITE] });
  expect(failed.code).toBe(1);
  expect(failed.said).toContain('could not be deleted');
  expect(failed.images['old-api']).toEqual([]);
  const next = stack('start', { images: failed.images, containers: failed.containers });
  expect(next.code).toBe(0);
  expect(next.images).toEqual({ [`new-${SITE}`]: [SITE], [`new-${API}`]: [API] });
});

it('remove takes images, nameless ones of its containers and settings; missing images are fine', () => {
  const r = stack('remove', { images: { 'old-site': [], [`new-${SITE}`]: [SITE], other: ['other:1'] }, containers: running });
  expect(r.code).toBe(0);
  expect(r.images).toEqual({ other: ['other:1'] });
  expect(fs.readdirSync(path.dirname(file('.env'))).sort()).toEqual(['compose.yaml', 'settings.example', 'settings.mjs', 'stack.mjs']);
});

it('remove says which image it could not delete, and fails', () => {
  const r = stack('remove', { images: { 'old-site': [SITE], 'old-api': [API] }, stuck: ['old-site'] });
  expect(r.code).toBe(1);
  expect(r.said).toContain(`${SITE}: made-up docker says no`);
  expect(r.images).toEqual({ 'old-site': [SITE] });
});

it.each(['127.0.0.1', '0.0.0.0', '::', '::1'])('a port where a server listens on %s is in use', async (host) => {
  const server = net.createServer();
  await new Promise((resolve, reject) => { server.once('error', reject).listen({ port: 0, host, ipv6Only: host === '::' }, resolve); });
  const { port } = server.address();
  fs.writeFileSync(file('.env'), `SITE_PORT=${port}\nAPI_PORT=0\nOUTSIDE_PORT=0\n`);
  const r = stack('start');
  await new Promise((resolve) => { server.close(resolve); });
  expect(r.code).toBe(1);
  expect(r.said).toContain(`Port ${port} is in use`);
  expect(r.calls.filter((c) => c.startsWith('build'))).toEqual([]);
});
