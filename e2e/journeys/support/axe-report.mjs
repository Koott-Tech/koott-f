// The axe report for a journeys run (requirement 6). Playwright runs this as the
// config's globalSetup: it clears the last run's scans, and the function it
// returns runs once every journey has finished (global teardown) and writes
//
//   test-results/journeys/axe/report.json   every screen, every serious/critical node
//   test-results/journeys/axe/report.md     counts per screen, then the details
//
// (test-results/ is gitignored). Each screen is listed once per journey that
// visits it.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXCEPTIONS } from './axe-exceptions.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const AXE_DIR = path.join(root, 'test-results/journeys/axe');
export const RAW_DIR = path.join(AXE_DIR, 'raw');

const count = (list, f) => list.filter(f).length;

export function writeReport() {
  if (!fs.existsSync(RAW_DIR)) return null;
  // Journey by journey, each in the order its screens were visited.
  const screens = fs.readdirSync(RAW_DIR).filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(RAW_DIR, f), 'utf8')))
    .sort((a, b) => a.journey.localeCompare(b.journey) || a.at - b.at);

  const rows = screens.map((s) => {
    const v = s.violations;
    const excepted = Object.fromEntries(EXCEPTIONS.map((x) => [x.id, count(v, (n) => n.exception === x.id)]));
    return {
      journey: s.journey,
      screen: s.screen,
      url: s.url,
      scope: s.scope,
      critical: count(v, (n) => n.impact === 'critical'),
      serious: count(v, (n) => n.impact === 'serious'),
      criticalNotExcepted: count(v, (n) => n.impact === 'critical' && !n.exception),
      seriousNotExcepted: count(v, (n) => n.impact === 'serious' && !n.exception),
      excepted,
      unmeasured: (s.unmeasured || []).length,
      unmeasuredCX1: (s.unmeasured || []).filter((n) => n.exception === 'CX-1').length,
    };
  });
  const totals = rows.reduce((t, r) => {
    t.critical += r.critical; t.serious += r.serious;
    t.criticalNotExcepted += r.criticalNotExcepted; t.seriousNotExcepted += r.seriousNotExcepted;
    for (const [k, n] of Object.entries(r.excepted)) t.excepted[k] = (t.excepted[k] || 0) + n;
    t.unmeasured += r.unmeasured; t.unmeasuredCX1 += r.unmeasuredCX1;
    return t;
  }, { screens: rows.length, critical: 0, serious: 0, criticalNotExcepted: 0, seriousNotExcepted: 0, excepted: {}, unmeasured: 0, unmeasuredCX1: 0 });

  const report = {
    generatedAt: new Date().toISOString(),
    axe: screens[0]?.axe || null,
    rules: 'WCAG 2.0, 2.1 and 2.2, levels A and AA; serious and critical only',
    blocking: process.env.AXE_BLOCK === '1' ? 'critical violations that are not logged exceptions fail the journey' : 'report only (set AXE_BLOCK=1 to fail on critical)',
    exceptions: EXCEPTIONS.map(({ id, title }) => ({ id, title })),
    totals,
    screens: rows,
    details: screens,
  };
  fs.mkdirSync(AXE_DIR, { recursive: true });
  fs.writeFileSync(path.join(AXE_DIR, 'report.json'), JSON.stringify(report, null, 2));

  const ex = (r) => EXCEPTIONS.map((x) => r.excepted[x.id] || 0).join(' / ');
  const md = [
    '# Axe on the client journeys',
    '',
    `${report.generatedAt} · axe ${report.axe} · ${report.rules} · ${report.blocking}.`,
    '',
    `Totals over ${totals.screens} screen scans: **${totals.critical} critical** (${totals.criticalNotExcepted} not excepted), **${totals.serious} serious** (${totals.seriousNotExcepted} not excepted); logged exceptions ${EXCEPTIONS.map((x) => `${x.id} ${totals.excepted[x.id] || 0}`).join(', ')}.`,
    '',
    `Contrast axe could not measure (text over a gradient or image; not counted above): ${totals.unmeasured} nodes, ${totals.unmeasuredCX1} of them white button labels on a gradient (CX-1).`,
    '',
    `| Journey | Screen | URL | Critical | Serious | Not excepted (crit / ser) | ${EXCEPTIONS.map((x) => x.id).join(' / ')} | Unmeasured (CX-1) |`,
    '|---|---|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.journey} | ${r.screen} | \`${r.url}\` | ${r.critical} | ${r.serious} | ${r.criticalNotExcepted} / ${r.seriousNotExcepted} | ${ex(r)} | ${r.unmeasured} (${r.unmeasuredCX1}) |`),
    '',
    '## Logged exceptions',
    '',
    ...EXCEPTIONS.map((x) => `- **${x.id}**: ${x.title}`),
    '',
    '## Violations by screen',
    '',
    ...screens.flatMap((s) => [
      `### ${s.journey} › ${s.screen} (\`${s.url}\`)`,
      '',
      ...(s.violations.length ? s.violations.map((v) => `- ${v.impact} · \`${v.rule}\`${v.exception ? ` · **${v.exception}**` : ''} · \`${v.selector}\`${v.fg ? ` · ${v.fg} on ${v.bg} (${v.ratio}:1)` : ''}`) : ['- none']),
      ...(s.unmeasured || []).map((v) => `- unmeasured · \`${v.rule}\` (${v.reason})${v.exception ? ` · **${v.exception}**` : ''} · \`${v.selector}\``),
      '',
    ]),
  ].join('\n');
  fs.writeFileSync(path.join(AXE_DIR, 'report.md'), md);
  process.stdout.write(`\n[axe] ${totals.screens} screens: ${totals.critical} critical (${totals.criticalNotExcepted} not excepted), ${totals.serious} serious (${totals.seriousNotExcepted} not excepted), ${totals.unmeasuredCX1} CX-1 labels unmeasured → ${path.relative(root, path.join(AXE_DIR, 'report.md'))}\n`);
  return report;
}

export default async function globalSetup() {
  fs.rmSync(AXE_DIR, { recursive: true, force: true });
  return async () => { writeReport(); };
}
