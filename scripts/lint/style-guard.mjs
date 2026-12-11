#!/usr/bin/env node
// The style guard's ledger and the raw-colour count (story 1.1). Run by
// `npm run lint` after ESLint.
//
//   node scripts/lint/style-guard.mjs           check, print the count
//   node scripts/lint/style-guard.mjs --prune   lower the allow-list to what the
//                                               code now has (never raises it)
//   node scripts/lint/style-guard.mjs --json    the count as JSON on stdout
//
// What it checks, against eslint/style-guard-allowlist.json:
//   - JS/TS outside src/styles/ (through ESLint, the koott/* rules only, in
//     count mode) and CSS files outside src/styles/ (the same patterns);
//   - a file over its allowance fails (ESLint already reports the JS ones);
//   - a file under its allowance fails too, with "--prune": the list follows
//     the code down, so it can only shrink.
//
// The count: raw hex colours outside src/styles/ in public and client code
// (staff folders below and tests left out), the OKR-5 measure. Phase 0
// counted 2,992 six-digit hex literals in 157 JS files across all of src/.
// The run also writes test-results/lint/style-guard.json, which CI puts in its
// step summary.

import fs from 'node:fs';
import path from 'node:path';
import { ESLint } from 'eslint';
import koott, { ALLOWLIST_PATH, GUARD_FILES, GUARD_IGNORES, HEX_RE, IMPORTANT_RE, ROOT, RULES, matches, relPath } from '../../eslint/plugin-koott/index.mjs';

/** Staff-side code: left out of the public/client count (still guarded). */
export const STAFF_DIRS = [
  'src/app/admin/', 'src/app/board-kit/', 'src/app/dev/', 'src/app/finance/', 'src/app/hr/',
  'src/app/marketing/', 'src/app/operations/', 'src/app/psychologist/', 'src/app/staff/',
  'src/app/staff-login/', 'src/app/superadmin/', 'src/app/tasks/',
  'src/components/admin/', 'src/components/board/', 'src/components/cms/', 'src/components/finance/',
  'src/components/hr/', 'src/components/marketing/', 'src/components/ops/', 'src/components/tasks/',
  'src/components/training/', 'src/components/therapist/', 'src/lib/board/',
];
const PHASE0 = { colours: 2992, files: 157 };

const args = new Set(process.argv.slice(2));
const isStaff = (f) => STAFF_DIRS.some((d) => f.startsWith(d));
const isTest = (f) => /(^|\/)__tests__\//.test(f) || /\.(test|spec)\.[cm]?[jt]sx?$/.test(f);

/** { file: { rule: count } } for the code as it is. */
async function measure() {
  const counts = {};
  const add = (file, rule, n) => {
    if (!n) return;
    (counts[file] ||= {})[rule] = (counts[file][rule] || 0) + n;
  };

  const eslint = new ESLint({
    cwd: ROOT,
    ruleFilter: ({ ruleId }) => ruleId.startsWith('koott/'),
    overrideConfig: {
      files: GUARD_FILES,
      ignores: GUARD_IGNORES,
      plugins: { koott },
      rules: Object.fromEntries(RULES.map((r) => [`koott/${r}`, ['error', { count: true }]])),
    },
  });
  const results = await eslint.lintFiles(['src']);
  for (const r of results) {
    const file = relPath(r.filePath);
    for (const m of r.messages) {
      if (m.ruleId?.startsWith('koott/')) add(file, m.ruleId.slice(6), 1);
      else if (m.fatal) throw new Error(`${file}: ${m.message}`);
    }
  }

  // CSS outside src/styles/ (ESLint does not read CSS).
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
  for (const p of walk(path.join(ROOT, 'src'))) {
    const file = relPath(p);
    if (!file.endsWith('.css') || file.startsWith('src/styles/') || isTest(file)) continue;
    const css = fs.readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
    // Colours inside url(data:...) are part of an inline image, not a style.
    const noUrls = css.replace(/url\((['"]?)data:[^)]*\1\)/g, (u) => ' '.repeat(u.length));
    add(file, 'no-raw-colour', matches(HEX_RE, noUrls).length);
    add(file, 'no-important', matches(IMPORTANT_RE, css).length);
  }
  return counts;
}

function readList() {
  return fs.existsSync(ALLOWLIST_PATH) ? JSON.parse(fs.readFileSync(ALLOWLIST_PATH, 'utf8')) : null;
}

function writeList(files) {
  const sorted = Object.fromEntries(Object.keys(files).sort().map((f) => [f, Object.fromEntries(RULES.filter((r) => files[f][r]).map((r) => [r, files[f][r]]))]));
  const totals = Object.fromEntries(RULES.map((r) => [r, Object.values(sorted).reduce((s, x) => s + (x[r] || 0), 0)]));
  const doc = {
    about: 'Style guard allow-list (story 1.1): per file, how many raw hex colours, !important and <style dangerouslySetInnerHTML> it may still hold. It may only shrink: lower it with `node scripts/lint/style-guard.mjs --prune` when code gets cleaner; never raise a number or add a file. src/lib/__tests__/styleGuard.test.js fails if the totals grow.',
    totals,
    files: sorted,
  };
  fs.writeFileSync(ALLOWLIST_PATH, `${JSON.stringify(doc, null, 2)}\n`);
  return totals;
}

function rawColourCount(counts) {
  const sum = (pred) => {
    let colours = 0;
    let files = 0;
    for (const [f, c] of Object.entries(counts)) {
      if (!pred(f) || !c['no-raw-colour']) continue;
      colours += c['no-raw-colour'];
      files += 1;
    }
    return { colours, files };
  };
  return {
    publicClient: sum((f) => !isStaff(f) && !isTest(f)),
    all: sum((f) => !isTest(f)),
    phase0: PHASE0,
  };
}

const counts = await measure();
const list = readList();

if (!list && !args.has('--init')) {
  console.error('[style-guard] eslint/style-guard-allowlist.json is missing.');
  process.exit(1);
}
if (args.has('--init')) {
  if (list) {
    console.error('[style-guard] the allow-list exists already; it may only shrink (--prune).');
    process.exit(1);
  }
  writeList(counts);
  console.log('[style-guard] wrote eslint/style-guard-allowlist.json');
}

const allowed = readList().files;
const grown = [];
const stale = [];
for (const file of new Set([...Object.keys(counts), ...Object.keys(allowed)])) {
  for (const rule of RULES) {
    const has = counts[file]?.[rule] || 0;
    const may = allowed[file]?.[rule] || 0;
    if (has > may) grown.push(`${file}: ${rule} ${has} (may keep ${may})`);
    else if (has < may) stale.push({ file, rule, has, may });
  }
}

if (args.has('--prune') && stale.length) {
  const next = structuredClone(allowed);
  for (const { file, rule, has } of stale) {
    if (has) next[file][rule] = has;
    else delete next[file][rule];
    if (!Object.keys(next[file]).length) delete next[file];
  }
  writeList(next);
  console.log(`[style-guard] lowered ${stale.length} allowance(s) in eslint/style-guard-allowlist.json`);
  stale.length = 0;
}

const count = rawColourCount(counts);
fs.mkdirSync(path.join(ROOT, 'test-results/lint'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'test-results/lint/style-guard.json'), `${JSON.stringify({ ...count, grown: grown.length, stale: stale.length }, null, 2)}\n`);

if (args.has('--json')) {
  console.log(JSON.stringify(count));
} else {
  const n = (x) => x.toLocaleString('en-US');
  console.log(`[style-guard] raw colours outside src/styles/, public and client code: ${n(count.publicClient.colours)} in ${n(count.publicClient.files)} files (all code: ${n(count.all.colours)} in ${n(count.all.files)}; Phase 0: ${n(PHASE0.colours)} in ${n(PHASE0.files)})`);
}

if (grown.length) {
  console.error(`[style-guard] ${grown.length} over the allow-list (new raw colour, !important or injected <style>; use src/styles/tokens.css):`);
  grown.forEach((g) => console.error(`  ${g}`));
}
if (stale.length) {
  console.error(`[style-guard] ${stale.length} allowance(s) above what the code now has; run \`node scripts/lint/style-guard.mjs --prune\` and commit eslint/style-guard-allowlist.json:`);
  stale.forEach((s) => console.error(`  ${s.file}: ${s.rule} ${s.has} (list says ${s.may})`));
}
process.exit(grown.length || stale.length ? 1 : 0);
