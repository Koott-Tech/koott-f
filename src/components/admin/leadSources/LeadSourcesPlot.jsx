'use client';

/**
 * LeadSourcesChart's bars (story 14.2, CH-15), moved unchanged out of
 * LeadSourcesChart.jsx, which loads this file with next/dynamic so recharts is
 * not in the Lead sources page's first JavaScript.
 */
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatIndianNumber } from '@/components/admin/home/homeFormat';
import { LEADS, PAYING } from './LeadSourcesChart';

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

export default function LeadSourcesPlot({ rows }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 0 }} barCategoryGap="24%" barGap={2}>
        <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={TICK} tickFormatter={formatIndianNumber} />
        <YAxis type="category" dataKey="label" width={112} tickLine={false} axisLine={false} tick={TICK} tickFormatter={(v) => short(v)} />
        <Tooltip content={<TooltipCard />} cursor={{ fill: 'var(--color-chart-track)', opacity: 0.5 }} />
        <Bar dataKey="leads" fill={LEADS} radius={[0, 4, 4, 0]} isAnimationActive animationDuration={450} />
        <Bar dataKey="paying" fill={PAYING} radius={[0, 4, 4, 0]} isAnimationActive animationDuration={450} />
      </BarChart>
    </ResponsiveContainer>
  );
}
