'use client';

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatIndianNumber } from '@/components/admin/home/homeFormat';

// Colours are theme tokens (src/styles/board/theme.css), as BoardUI's free
// dashboard chart blocks use them.
const LEADS = 'var(--color-chart-1)';
const PAYING = 'var(--color-chart-2-active)';
const TICK = { fontSize: 12, fill: 'var(--color-text-tertiary)' };

const short = (s, max = 16) => (String(s).length > max ? `${String(s).slice(0, max - 1)}…` : String(s));

function TooltipCard({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload || {};
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-separator-border bg-background-full px-3 py-2 text-caption-1-regular text-text-primary shadow-sm">
      <span className="text-caption-1-medium">{label}</span>
      <span className="flex items-center gap-1.5">
        <span className="size-2 rounded-full" style={{ background: LEADS }} aria-hidden />
        {formatIndianNumber(row.leads)} leads
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-2 rounded-full" style={{ background: PAYING }} aria-hidden />
        {formatIndianNumber(row.paying)} paying
      </span>
    </div>
  );
}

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
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 0 }} barCategoryGap="24%" barGap={2}>
              <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={TICK} tickFormatter={formatIndianNumber} />
              <YAxis type="category" dataKey="label" width={112} tickLine={false} axisLine={false} tick={TICK} tickFormatter={(v) => short(v)} />
              <Tooltip content={<TooltipCard />} cursor={{ fill: 'var(--color-chart-track)', opacity: 0.5 }} />
              <Bar dataKey="leads" fill={LEADS} radius={[0, 4, 4, 0]} isAnimationActive animationDuration={450} />
              <Bar dataKey="paying" fill={PAYING} radius={[0, 4, 4, 0]} isAnimationActive animationDuration={450} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="py-6 text-center text-body-regular text-text-secondary">No leads in this period.</p>
      )}
    </figure>
  );
}
