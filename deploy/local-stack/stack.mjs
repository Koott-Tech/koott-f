#!/usr/bin/env node
/**
 * The whole site from containers on this Mac (story 1.3; compose.yaml).
 *
 *   npm run stack -- start     checks the disk, makes the settings and a certificate on the first
 *                              start, builds both images from the commits checked out here, prepares
 *                              the database, adds made-up people, waits until all is healthy and
 *                              prints the addresses. Run again: keeps the data, takes what is new
 *   npm run stack -- stop      stops the containers; the data stays
 *   npm run stack -- remove    removes this project's containers, networks, volumes, images and
 *                              settings, and nothing else. The data goes with them
 *
 *   KOOTT_B=<folder>           koott-b's checkout, if it is not beside this one
 *
 * It needs Docker, openssl, git and koott-b's checkout; no npm install in either.
 *
 * A build is made from the files as they are and marked with the commit; when files were changed
 * since, it says so. Every docker command names the project koott-whole-local or the images' tag
 * whole-local, so no other container, volume or image is touched. Docker's shared build cache is
 * left alone, also by remove: other projects use it too.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { newSettings, readSettings } from './settings.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.resolve(HERE, '../..');
const KOOTT_B = path.resolve(process.env.KOOTT_B || path.join(SITE, '../koott-b'));
const PROJECT = 'koott-whole-local';
const IMAGES = { site: 'koott-f-image:whole-local', api: 'koott-b-image:whole-local' };
const EXAMPLE = path.join(HERE, 'settings.example');
const ENV = path.join(HERE, '.env');
const [KEY, CERT] = ['tls-key.pem', 'tls-cert.pem'].map((f) => path.join(HERE, f));
const GB_NEEDED = 12; // both images, the layers they are built from, and room to spare

const say = (line) => process.stdout.write(`${line}\n`);
const stop = (why) => { process.stderr.write(`${why}\n`); process.exit(1); };

function run(command, args, { quiet = false, input } = {}) {
  const out = quiet ? 'pipe' : 'inherit';
  const r = spawnSync(command, args, { cwd: HERE, input, encoding: 'utf8', maxBuffer: 1e8, env: { ...process.env, KOOTT_B }, stdio: [input ? 'pipe' : 'ignore', out, out] });
  return { ok: r.status === 0, out: `${r.stdout || ''}`.trim(), said: `${r.stderr || ''}${r.error?.message || ''}`.trim() };
}
function must(what, command, args, opts) {
  const r = run(command, args, opts);
  if (!r.ok) stop(`${what} failed.${r.said ? `\n${r.said.slice(-1500)}` : ''}`);
  return r.out;
}
/** The example does when compose only has to read its own names (stop, remove). */
const composeArgs = () => ['compose', '--project-name', PROJECT, '--project-directory', HERE, '-f', path.join(HERE, 'compose.yaml'), '--env-file', fs.existsSync(ENV) ? ENV : EXAMPLE];
const compose = (what, args, opts) => must(what, 'docker', [...composeArgs(), ...args], opts);

const free = (port) => new Promise((resolve) => {
  const s = net.createServer().once('error', () => resolve(false)).once('listening', () => s.close(() => resolve(true)));
  s.listen(Number(port), '127.0.0.1');
});

function commitOf(folder) {
  const git = (...args) => run('git', ['-C', folder, ...args], { quiet: true });
  const commit = git('rev-parse', 'HEAD');
  if (!commit.ok) stop(`${folder} is not a git checkout.`);
  if (git('status', '--porcelain').out) say(`Note: ${folder} has changes that are not in its commit ${commit.out.slice(0, 7)}.`);
  return commit.out;
}

/** Builds an image. Returns the id of the one it replaced, if any. */
function build(what, image, folder, args) {
  const id = () => run('docker', ['image', 'inspect', '--format', '{{.Id}}', image], { quiet: true }).out;
  const before = id();
  say(`Building ${what} ...`);
  must(`Building ${what}`, 'docker', ['build', '--quiet', '--tag', image, ...args.flatMap((a) => ['--build-arg', a]), folder], { quiet: true });
  return before && before !== id() ? before : null;
}

async function start() {
  if (!run('docker', ['info'], { quiet: true }).ok) stop('Docker does not answer. Start Docker Desktop first.');
  if (!fs.existsSync(path.join(KOOTT_B, 'deploy/local-aws/flowStandIns.js'))) stop(`koott-b is not at ${KOOTT_B}. Say where: KOOTT_B=<folder> npm run stack -- start`);
  const disk = fs.statfsSync(HERE);
  const gb = Math.floor((disk.bavail * disk.bsize) / 1e9);
  if (gb < GB_NEEDED) stop(`Only ${gb} GB of disk is free, and the stack needs ${GB_NEEDED}. Nothing was built.`);

  fs.writeFileSync(ENV, newSettings(fs.readFileSync(EXAMPLE, 'utf8'), fs.existsSync(ENV) ? fs.readFileSync(ENV, 'utf8') : ''), { mode: 0o600 });
  const s = readSettings(fs.readFileSync(ENV, 'utf8'));
  if (!fs.existsSync(KEY) || !fs.existsSync(CERT)) {
    must('Making a certificate', 'openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '3650', '-keyout', KEY, '-out', CERT, '-subj', '/CN=koott stand-ins on this Mac',
      '-addext', 'subjectAltName=DNS:api.razorpay.com,DNS:oauth2.googleapis.com,DNS:www.googleapis.com'], { quiet: true });
    fs.chmodSync(KEY, 0o644); // the container's user is another one; only this stack trusts it
  }
  if (!run('docker', [...composeArgs(), 'ps', '--status', 'running', '--quiet', 'outside'], { quiet: true }).out) {
    for (const name of ['SITE_PORT', 'API_PORT', 'OUTSIDE_PORT']) {
      if (!(await free(s[name]))) stop(`Port ${s[name]} is in use. Choose another ${name} in ${ENV}.`);
    }
  }

  const replaced = [
    build('koott-b', IMAGES.api, KOOTT_B, [`GIT_COMMIT=${commitOf(KOOTT_B)}`]),
    build('the site', IMAGES.site, SITE, [
      `NEXT_PUBLIC_API_URL=http://localhost:${s.API_PORT}/api`, `NEXT_PUBLIC_APP_URL=http://localhost:${s.SITE_PORT}`, `NEXT_PUBLIC_SITE_URL=http://localhost:${s.SITE_PORT}`,
      `NEXT_PUBLIC_RAZORPAY_KEY_ID=${s.RAZORPAY_KEY_ID}`, 'NEXT_PUBLIC_OPERATIONS_WHATSAPP=910000000000', 'NEXT_PUBLIC_DEMO_MEDIA=true', 'NEXT_PUBLIC_ALLOW_INDEXING=false',
      `KOOTT_GIT_COMMIT=${commitOf(SITE)}`,
    ]),
  ].filter(Boolean);

  say('Preparing the database ...');
  compose('Starting Postgres', ['up', '--detach', '--wait', 'db'], { quiet: true });
  // As the RDS master user is: may make roles and databases, is no superuser.
  compose('Making the database admin', ['exec', '-T', 'db', 'psql', '-q', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres'], { quiet: true,
    input: `select 'create role koott_admin' where not exists (select 1 from pg_roles where rolname = 'koott_admin') \\gexec
alter role koott_admin login createdb createrole password '${s.DB_ADMIN_PASSWORD}';\n` });
  const task = (what, name) => compose(what, ['run', '--rm', '-T', name], { quiet: true });
  task('Preparing the database server', 'bootstrap');
  task('The migrations', 'migrate');
  task('Setting the address of the listing refresh', 'listing');
  say(task('Adding the made-up people', 'sample'));

  say('Starting everything ...');
  compose('Starting', ['up', '--detach', '--wait', '--wait-timeout', '180'], { quiet: true });
  for (const id of replaced) run('docker', ['image', 'rm', id], { quiet: true });

  say(`
All healthy.
  The site      http://localhost:${s.SITE_PORT}
  The API       http://localhost:${s.API_PORT}/api
  Sign in       with ${s.PHONE_OTP_TEST_NUMBERS.split(',')[0]} and the code ${s.PHONE_OTP_TEST_CODE}; staff at /staff-login as admin@example.test,
                password SAMPLE_PASSWORD in ${path.relative(SITE, ENV)}
  Journeys      npm run containers
  Paying works in the journeys only: another browser would open Razorpay's own window, which does not know this stack.`);
}

const actions = {
  start,
  stop: () => compose('Stopping', ['stop']),
  remove: () => {
    compose('Removing', ['--profile', 'task', 'down', '--volumes']);
    for (const image of Object.values(IMAGES)) run('docker', ['image', 'rm', image], { quiet: true });
    for (const f of [ENV, KEY, CERT]) fs.rmSync(f, { force: true });
  },
};
if (!Object.hasOwn(actions, process.argv[2] || '')) stop('Usage: npm run stack -- start | stop | remove');
await actions[process.argv[2]]();
