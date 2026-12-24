// One measurement line for a CI job's step summary (story 13.2, requirement 6).
//
//   node scripts/ci/summary.mjs <check> <outcome>
//
// <check>    lint | style-guard | typecheck | jest | build | journeys | conversions | gate | urls | kept-pages
// <outcome>  the step's outcome (`${{ steps.<id>.outcome }}`: success, failure,
//            cancelled, skipped)
//
// Writes the line to $GITHUB_STEP_SUMMARY when set (GitHub Actions), else prints
// it. Reads only files the checks wrote themselves; never fails the job (the
// check's own step does that), so it runs with `if: always()`.
//
//   lint       errors held in eslint-suppressions.json (by rule): known errors
//              that do not fail lint; any other error does
//   style-guard test-results/lint/style-guard.json (scripts/lint/style-guard.mjs,
//              run by `npm run lint`): the raw-colour count (OKR-5)
//   jest       test-results/jest/results.json (jest --json)
//   journeys   test-results/journeys/results.json (Playwright json reporter)
//   conversions test-results/conversions.json      (Playwright json reporter)
//   gate       test-results/gate/results.json      (Playwright json reporter)
//   urls       test-results/old-addresses.json     (Playwright json reporter)
//   kept-pages test-results/kept-pages.json        (Playwright json reporter)
//
// The axe counts are added by `npm run axe:check`, the SEO lines by `npm run seo:check`.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const readJson = (rel) => {
  try { return JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8')); } catch { return null; }
};

/** errors held by eslint-suppressions.json: { total, files, byRule } */
export function suppressedErrors(suppressions) {
  const byRule = {};
  let total = 0;
  for (const rules of Object.values(suppressions || {})) {
    for (const [rule, { count }] of Object.entries(rules)) {
      byRule[rule] = (byRule[rule] || 0) + count;
      total += count;
    }
  }
  return { total, files: Object.keys(suppressions || {}).length, byRule };
}

/** Playwright json reporter stats → "84/84 passed" (flaky and skipped named when any). */
export function playwrightLine(results) {
  if (!results?.stats) return 'no results file';
  const { expected = 0, unexpected = 0, flaky = 0, skipped = 0 } = results.stats;
  const total = expected + unexpected + flaky + skipped;
  const extra = [unexpected && `${unexpected} failed`, flaky && `${flaky} flaky`, skipped && `${skipped} skipped`].filter(Boolean);
  return `${expected}/${total} passed${extra.length ? ` (${extra.join(', ')})` : ''}`;
}

export function line(check, outcome) {
  const tag = outcome === 'success' ? 'pass' : (outcome || 'unknown').toUpperCase();
  switch (check) {
    case 'lint': {
      const s = suppressedErrors(readJson('eslint-suppressions.json'));
      const rules = Object.entries(s.byRule).sort((a, b) => b[1] - a[1]).map(([r, n]) => `${r} ${n}`).join(', ');
      return `${tag} · lint: no new errors allowed; ${s.total} known errors suppressed in ${s.files} files (${rules}); warnings do not fail`;
    }
    case 'style-guard': {
      const g = readJson('test-results/lint/style-guard.json');
      if (!g) return `${tag} · raw colours: no results file (lint stopped before the style guard)`;
      const n = (x) => x.toLocaleString('en-US');
      return `${tag} · raw colours outside src/styles/ (public and client code): ${n(g.publicClient.colours)} in ${n(g.publicClient.files)} files; all code ${n(g.all.colours)} in ${n(g.all.files)}; Phase 0 ${n(g.phase0.colours)} in ${n(g.phase0.files)}. Style guard: ${g.grown} over the allow-list, ${g.stale} to prune`;
    }
    case 'typecheck':
      return `${tag} · typecheck: tsc --noEmit`;
    case 'jest': {
      const j = readJson('test-results/jest/results.json');
      const counts = j ? `${j.numPassedTests}/${j.numTotalTests} tests passed in ${j.numTotalTestSuites} suites` : 'no results file';
      return `${tag} · unit tests (Jest): ${counts}`;
    }
    case 'build':
      return `${tag} · production build (next build)`;
    case 'journeys':
      return `${tag} · client journeys: ${playwrightLine(readJson('test-results/journeys/results.json'))}`;
    case 'conversions':
      return `${tag} · ad conversions, consent and health privacy: ${playwrightLine(readJson('test-results/conversions.json'))}`;
    case 'gate':
      return `${tag} · screenshot gate (EX-1, 0 px): ${playwrightLine(readJson('test-results/gate/results.json'))}`;
    case 'urls':
      return `${tag} · old addresses (urls:guard): ${playwrightLine(readJson('test-results/old-addresses.json'))}`;
    case 'kept-pages':
      return `${tag} · no visitor's address in a kept page: ${playwrightLine(readJson('test-results/kept-pages.json'))}`;
    default:
      throw new Error(`unknown check "${check}" (lint, style-guard, typecheck, jest, build, journeys, conversions, gate, urls, kept-pages)`);
  }
}

function main() {
  const [check, outcome] = process.argv.slice(2);
  const text = `- ${line(check, outcome)}\n`;
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  process.stdout.write(text);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
