// The axe regression check (story 13.2): run after `npm run journeys`, it reads
// the report the run wrote (test-results/journeys/axe/report.json) and fails when
// the critical or serious violations that are not logged exceptions rise above
// the committed baseline (e2e/journeys/axe-baseline.json) for the platform it runs
// on: darwin (the Mac) and linux (CI) each keep their own measured counts.
//
//   npm run axe:check
//
// The journeys themselves keep their own rule (AXE_BLOCK=1 fails a journey on a
// non-excepted critical violation); this check only compares totals, so the
// known violations already in the baseline report without blocking, and any new
// one blocks. When a count falls below the baseline it passes and says so: lower
// the baseline in the same commit as the fix, so the gain is kept.
//
// In GitHub Actions ($GITHUB_STEP_SUMMARY set) the counts are added to the step summary.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { AXE_DIR } from './axe-report.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const BASELINE_FILE = path.resolve(here, '../axe-baseline.json');
export const COUNTS = ['criticalNotExcepted', 'seriousNotExcepted'];
const LABEL = { criticalNotExcepted: 'critical', seriousNotExcepted: 'serious' };

/**
 * The counts for one platform from axe-baseline.json ({ darwin: {...}, linux: {...} }).
 * @param {Record<string, any>} file  the parsed baseline file
 * @param {string} platform  process.platform
 * @returns {{ criticalNotExcepted: number, seriousNotExcepted: number }}
 */
export function baselineFor(file, platform) {
  const counts = file?.[platform];
  if (!counts || typeof counts !== 'object') {
    const known = Object.keys(file || {}).filter((k) => file[k] && typeof file[k] === 'object');
    throw new Error(`axe-baseline.json has no counts for platform "${platform}" (it has: ${known.join(', ') || 'none'}); measure them with npm run journeys on that platform`);
  }
  return counts;
}

/**
 * @param {{ criticalNotExcepted: number, seriousNotExcepted: number }} totals  from report.json
 * @param {{ criticalNotExcepted: number, seriousNotExcepted: number }} baseline
 * @returns {{ ok: boolean, rows: { name: string, now: number, baseline: number, change: 'up'|'down'|'same' }[] }}
 */
export function compareAxe(totals, baseline) {
  const rows = COUNTS.map((k) => {
    const now = Number(totals[k]);
    const was = Number(baseline[k]);
    if (!Number.isInteger(now) || !Number.isInteger(was)) throw new Error(`axe count ${k} is missing (report ${totals[k]}, baseline ${baseline[k]})`);
    return { name: LABEL[k], now, baseline: was, change: now > was ? 'up' : now < was ? 'down' : 'same' };
  });
  return { ok: rows.every((r) => r.change !== 'up'), rows };
}

function main() {
  const reportFile = path.join(AXE_DIR, 'report.json');
  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (!fs.existsSync(reportFile)) {
    const msg = `axe: no report at ${path.relative(process.cwd(), reportFile)}; run \`npm run journeys\` first`;
    process.stderr.write(`${msg}\n`);
    if (summary) fs.appendFileSync(summary, `- FAIL · ${msg}\n`);
    process.exitCode = 1;
    return;
  }
  const report = JSON.parse(fs.readFileSync(reportFile, 'utf8'));
  const baseline = baselineFor(JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf8')), process.platform);
  const { ok, rows } = compareAxe(report.totals, baseline);
  const t = report.totals;
  const lines = [
    `axe over ${t.screens} screen scans (${process.platform} baseline): ${t.critical} critical (${t.criticalNotExcepted} not excepted), ${t.serious} serious (${t.seriousNotExcepted} not excepted)`,
    ...rows.map((r) => `${r.name} not excepted: ${r.now} (baseline ${r.baseline})${r.change === 'up' ? ' REGRESSION' : r.change === 'down' ? ' lower than the baseline: lower e2e/journeys/axe-baseline.json (${process.platform}) in this commit' : ''}`),
  ];
  for (const l of lines) process.stdout.write(`[axe:check] ${l}\n`);
  if (!ok) process.stderr.write('[axe:check] new critical or serious axe violations; see test-results/journeys/axe/report.md\n');
  if (summary) fs.appendFileSync(summary, `${lines.map((l, i) => `${i === 0 ? `- ${ok ? 'pass' : 'FAIL'} · ` : '  - '}${l}`).join('\n')}\n`);
  process.exitCode = ok ? 0 : 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main();
