'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { RiArrowRightSLine } from '@remixicon/react';
import { KitPage, Section } from '@/components/admin/kit/pageUi';
import { cx } from '@/lib/board/cx';
import { parseRange, reportPath, withRange } from './analyticsRange';
import { REPORT_GROUPS, REPORTS } from './reports';

/**
 * Reports (/marketing/reports): every detailed report, by group, as kit
 * cards (admin redesign S7.2). Each opens /marketing/reports/<k> (Real-time:
 * /marketing/real-time). No request here; a range in this page's URL is
 * carried onto the links, else the report uses the session's last range.
 */

const CARD_LINK = cx(
  'group flex min-w-0 items-start gap-3 rounded-xl border border-separator-border bg-background-full p-4 transition-colors',
  'hover:border-accent-700 hover:bg-background-primary-hover',
  'outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
);

function List() {
  const sel = parseRange(useSearchParams());
  const href = (k) => (sel ? withRange(reportPath(k), sel) : reportPath(k));
  return REPORT_GROUPS.map((g) => (
    <Section key={g} title={g} id={`reports-${g.toLowerCase()}`}>
      <ul className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {REPORTS.filter((r) => r.grp === g).map((r) => (
          <li key={r.k} className="min-w-0">
            <Link href={href(r.k)} className={CARD_LINK}>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-body-semibold text-text-primary">{r.t}</span>
                <span className="text-caption-1-regular text-text-secondary">{r.d}</span>
              </span>
              <RiArrowRightSLine className="mt-0.5 size-5 shrink-0 text-foreground-icon-tertiary group-hover:text-accent-700" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  ));
}

const TITLE = 'Reports';
const DESCRIPTION = 'Every detailed report: traffic, behaviour, blog, bookings, campaigns and more.';

export default function ReportsPage() {
  return (
    <KitPage title={TITLE} description={DESCRIPTION}>
      <Suspense fallback={null}>
        <List />
      </Suspense>
    </KitPage>
  );
}
