#!/usr/bin/env node
/**
 * Builds the site's image for one environment, from one commit (parallel AWS story 9.2).
 *
 *   npm run build:image -- --environment staging|production --commit <commit> [--tag <name>]
 *                          [--platform linux/arm64|linux/amd64] [--check]
 *
 * The build's settings are read from the environment variables of this command
 * (deploy/release/settings.mjs, `when: build`). All of them are public. It stops before building
 * when one is missing or wrong, and names it without its value.
 *
 * The image is made from the commit itself, taken out of git into a new folder: changed or stray
 * files here, an .env file included, cannot get into it.
 *
 *   --tag        the image's name; koott-f:<commit, 12 characters>-<environment> when left out
 *   --platform   the processor the image is for; this computer's when left out
 *   --check      looks at the commit and the settings, and builds nothing
 *
 * The last line is for the release: {"environment","commit","image","id","platform"}, where `id`
 * is the image's fingerprint. Exit 0 when built, 1 when refused or failed.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { ENVIRONMENTS, SETTINGS, problems } from './settings.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PLATFORMS = ['linux/arm64', 'linux/amd64'];
const say = (line) => process.stderr.write(`${line}\n`);
const stop = (why) => { say(why); process.exit(1); };

let args;
try {
  args = parseArgs({ options: { environment: { type: 'string' }, commit: { type: 'string' }, tag: { type: 'string' }, platform: { type: 'string' }, check: { type: 'boolean', default: false } } }).values;
} catch (err) { stop(err.message); }
const { environment, platform } = args;
if (!ENVIRONMENTS.includes(environment)) stop(`Say which environment: --environment ${ENVIRONMENTS.join('|')}`);
if (platform && !PLATFORMS.includes(platform)) stop(`--platform is one of: ${PLATFORMS.join(', ')}`);
// Seven or more characters of a commit's own name: a branch or tag can move between two builds.
if (!/^[0-9a-f]{7,40}$/.test(args.commit || '')) stop('Say which commit: --commit <7 to 40 characters of its name>');

const found = spawnSync('git', ['-C', ROOT, 'rev-parse', '--verify', '--quiet', `${args.commit}^{commit}`], { encoding: 'utf8' });
const commit = (found.stdout || '').trim();
if (found.status !== 0 || !commit.startsWith(args.commit)) stop(`There is no commit ${args.commit} here.`);

const wrong = problems(environment, 'build', process.env);
if (wrong.length) stop(`The settings for ${environment} are not complete. Nothing was built.\n${wrong.map((p) => `  ${p.name} ${p.problem}`).join('\n')}`);
if (args.check) {
  say(`Commit ${commit.slice(0, 7)} and the settings for ${environment} are fine. Nothing was built.`);
  process.exit(0);
}

const image = args.tag || `koott-f:${commit.slice(0, 12)}-${environment}`;
const buildArgs = SETTINGS.filter((s) => s.when === 'build' && (process.env[s.name] || '').trim())
  .map((s) => `${s.name}=${process.env[s.name]}`).concat(`KOOTT_GIT_COMMIT=${commit}`);
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'koott-f-image-'));
let built;
try {
  execFileSync('tar', ['-x', '-C', folder], { input: execFileSync('git', ['-C', ROOT, 'archive', commit], { maxBuffer: 2e9 }) });
  say(`Building the site for ${environment} from ${commit.slice(0, 7)} ...`);
  built = spawnSync('docker', ['build', '--tag', image, ...(platform ? ['--platform', platform] : []), ...buildArgs.flatMap((a) => ['--build-arg', a]), folder], { stdio: ['ignore', 2, 2] });
} finally {
  fs.rmSync(folder, { recursive: true, force: true });
}
if (built.status !== 0) stop('The build failed.');
const [id, made] = execFileSync('docker', ['image', 'inspect', '--format', '{{.Id}} {{.Os}}/{{.Architecture}}', image], { encoding: 'utf8' }).trim().split(' ');
process.stdout.write(`${JSON.stringify({ environment, commit, image, id, platform: made })}\n`);
