/**
 * Story 14.2 requirement 1 (CH-15): the staff charts and the finance Excel
 * export load when they are used, not with the page.
 *  - Only the drawing files below import recharts, and every one of them is
 *    reached only through a dynamic import (next/dynamic), never a static one.
 *  - lib/financeExcelExport (write-excel-file) is imported only inside an
 *    Export click handler (`await import(...)`), never at the top of a file.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');

/** The files that draw with recharts; each is loaded with next/dynamic. */
const DRAWING = [
  'src/components/admin/marketing/chartPlots.jsx',
  'src/components/admin/leadSources/LeadSourcesPlot.jsx',
  'src/components/finance/FinanceDashboardCharts.jsx',
  'src/components/finance/TargetsCharts.jsx',
  'src/components/board/application/dashboard/revenue-chart-card.tsx',
  'src/components/board/application/dashboard/orders-chart-card.tsx',
];

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' || e.name === '__fixtures__' ? [] : files(p);
    return /\.(jsx?|tsx?|mjs)$/.test(e.name) ? [p] : [];
  });
}

const all = files(SRC).map((f) => ({ rel: path.relative(ROOT, f), src: fs.readFileSync(f, 'utf8') }));

/** A static import or re-export of `spec` ('…' or "…"), not import('…'). */
const staticImport = (spec) => new RegExp(`(?:^|\\n)\\s*(?:import|export)\\b[^;]*?from\\s*['"]${spec}['"]|(?:^|\\n)\\s*import\\s*['"]${spec}['"]`);

/** The ways a file can name `target` (repo-relative, no extension) in an import. */
function specsFor(fromRel, targetRel) {
  const noExt = targetRel.replace(/\.(jsx?|tsx?)$/, '');
  const alias = `@/${noExt.replace(/^src\//, '')}`;
  let rel = path.relative(path.dirname(fromRel), noExt).split(path.sep).join('/');
  if (!rel.startsWith('.')) rel = `./${rel}`;
  return [alias, rel].map((s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'));
}

describe('staff charts and the Excel export load when used (14.2, CH-15)', () => {
  test('only the drawing files import recharts', () => {
    const importers = all.filter((f) => /from\s*['"]recharts['"]/.test(f.src)).map((f) => f.rel).sort();
    expect(importers).toEqual([...DRAWING].sort());
  });

  test('every drawing file is reached only through a dynamic import', () => {
    for (const target of DRAWING) {
      const dynamicUsers = [];
      for (const f of all) {
        if (f.rel === target) continue;
        for (const spec of specsFor(f.rel, target)) {
          expect({ file: f.rel, target, static: staticImport(spec).test(f.src) }).toEqual({ file: f.rel, target, static: false });
          if (new RegExp(`import\\(\\s*['"]${spec}['"]`).test(f.src)) dynamicUsers.push(f.rel);
        }
      }
      expect({ target, dynamicUsers: dynamicUsers.length > 0 }).toEqual({ target, dynamicUsers: true });
    }
  });

  test('lib/financeExcelExport is imported only inside a click handler', () => {
    const lib = 'src/lib/financeExcelExport.js';
    const users = [];
    for (const f of all) {
      if (f.rel === lib) continue;
      for (const spec of specsFor(f.rel, lib)) {
        expect({ file: f.rel, static: staticImport(spec).test(f.src) }).toEqual({ file: f.rel, static: false });
        if (new RegExp(`await import\\(\\s*['"]${spec}['"]`).test(f.src)) users.push(f.rel);
      }
    }
    expect(users.sort()).toEqual([
      'src/app/finance/doctors/[psychologistId]/page.js',
      'src/app/finance/page.js',
      'src/app/finance/payouts/page.js',
    ]);
  });

  test('the check catches a static import', () => {
    const [alias] = specsFor('src/app/finance/page.js', 'src/lib/financeExcelExport.js');
    expect(staticImport(alias).test("import { exportFinanceRowsToExcel } from '@/lib/financeExcelExport';")).toBe(true);
    expect(staticImport(alias).test("const m = await import('@/lib/financeExcelExport');")).toBe(false);
  });
});
