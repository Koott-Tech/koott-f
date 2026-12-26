// node e2e/beta/proof/search.mjs — proves that a failing run prints and keeps no secret: runs the tests
// of typed.leak.mjs, which all fail, with made-up secrets, and searches the whole output and every file.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { formsOf } from '../hide.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const kept = path.join(root, 'test-results/beta');
const secrets = { SITE_PASSWORD: 'Site-made/up+7&k<v', DEMO_USERS_PASSWORD: 'People-made/up+9&q"w ', BETA_PROOF_LINK: '5f1e0c9a7b3d' };
const run = spawnSync(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', '-c', 'playwright.beta.config.mjs'], {
  cwd: root, encoding: 'utf8',
  env: { ...process.env, ...secrets, FORCE_COLOR: '1', BETA_PROOF: '1', BETA_URL: 'http://localhost:9', BETA_API_URL: 'http://localhost:9', BETA_THERAPIST: 'one@example.test', BETA_OTHER_THERAPIST: 'two@example.test' },
});
const files = fs.existsSync(kept) ? fs.readdirSync(kept, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.join(f.parentPath, f.name)) : [];
const said = { output: run.stdout + run.stderr, ...Object.fromEntries(files.map((f) => [path.relative(root, f), fs.readFileSync(f, 'latin1')])) };
const plain = (text) => text.replace(/\u001b\[[0-9;]*m/g, '');
const found = [];
for (const [where, text] of Object.entries(said)) {
  for (const [name, secret] of Object.entries(secrets)) for (const form of formsOf(secret.trim(), ['test', 'check'])) if (plain(text).includes(form)) found.push(`${name} in ${where}`);
}
const failed = /(\d+) failed/.exec(plain(said.output))?.[1];
console.log(`${failed || 0} tests failed as meant; ${plain(said.output).length} characters of output and ${files.length} files searched; [hidden] stands there ${plain(said.output).split('[hidden]').length - 1} times.`);
if (failed !== '6' || /\d+ passed/.test(plain(said.output)) || !plain(said.output).includes('[hidden]')) { console.log(plain(said.output).slice(0, 4000)); found.push('the six tests did not run as meant'); }
console.log(found.length ? `FOUND: ${[...new Set(found)].join('; ')}` : 'No secret found.');
process.exit(found.length ? 1 : 0);
