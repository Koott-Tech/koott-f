'use client';

import dynamic from 'next/dynamic';
import { ChartSkeleton } from '@/components/staff/ChartSkeleton';

// Colours are theme tokens (src/styles/board/theme.css), as BoardUI's free
// dashboard chart blocks use them.
export const LEADS = 'var(--color-chart-1)';
export const PAYING = 'var(--color-chart-2-active)';

// The bars load with recharts when the chart is shown (story 14.2, CH-15):
// LeadSourcesPlot.jsx draws them; the box keeps its height with a skeleton.
const LeadSourcesPlot = dynamic(() => import('./LeadSourcesPlot'), {
  ssr: false, loading: () => <ChartSkeleton className="h-full" />,
});

/**
 * LeadSourcesChart: leads and paying clients per source as horizontal bars
 * (recharts; BoardUI's chart blocks in src/components/board/application/
 * dashboard are fixed twelve-month demos, so this follows their styling).
 * `data` is chartData(): [{ label, leads, paying }], most leads first. The
 * same numbers are in the table below, so the drawing itself is hidden from
 * screen readers.
 */
export default function LeadSourcesChart({ data }) {
  const rows = data || [];
  const height = Math.max(120, rows.length * 44 + 32);
  return (
    <figure aria-labelledby="lead-sources-chart" className="flex min-w-0 flex-col gap-3 rounded-xl border border-separator-border bg-background-full p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <figcaption id="lead-sources-chart" className="text-body-medium text-text-primary">
            Leads by source
          </figcaption>
          <p className="text-caption-1-regular text-text-secondary">Leads that arrived in this period, and how many became paying clients.</p>
        </div>
        <dl className="flex shrink-0 items-center gap-4 text-caption-1-medium text-text-secondary">
          <div className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ background: LEADS }} aria-hidden />
            <dt>Leads</dt>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ background: PAYING }} aria-hidden />
            <dt>Paying</dt>
          </div>
        </dl>
      </div>
      {rows.length ? (
        <div aria-hidden className="w-full min-w-0" style={{ height }}>
          <LeadSourcesPlot rows={rows} />
        </div>
      ) : (
        <p className="py-6 text-center text-body-regular text-text-secondary">No leads in this period.</p>
      )}
    </figure>
  );
}
