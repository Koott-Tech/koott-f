'use client';

/**
 * The recharts drawing of the /marketing charts (story 14.2, CH-15), moved
 * unchanged out of charts.jsx, which loads it with next/dynamic so recharts is
 * not in a marketing page's first JavaScript. charts.jsx keeps each chart's
 * box, accessible name, legend and centre text.
 */
import {
  Area,
  Bar,
  BarChart,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { compact } from '@/components/marketing/ui';
import { fmtDay, SERIES, PARTS, TooltipCard } from './charts';

const TICK = { fontSize: 12, fill: 'var(--color-text-tertiary)' };

/** TrendChart's drawing: this period's line and area, the previous period dashed. */
export function TrendPlot({ rows, series, fmt, gradientId }) {
  const [cur, prev] = series;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={rows} margin={{ top: 4, right: 6, bottom: 0, left: 0 }} accessibilityLayer={false}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-chart-2)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--color-chart-2)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <YAxis width={40} allowDecimals={false} tickCount={4} tickFormatter={compact} tickLine={false} axisLine={false} tick={TICK} />
        <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={10} minTickGap={24} interval="preserveStartEnd" tick={TICK} tickFormatter={(d) => fmtDay(d)} />
        <Tooltip
          cursor={{ stroke: 'var(--color-chart-cursor)', strokeWidth: 1, strokeDasharray: '4 4' }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const row = payload[0].payload;
            return (
              <TooltipCard
                title={fmtDay(row.day, { weekday: 'short', day: 'numeric', month: 'short' })}
                rows={series.map((s, i) => ({ label: s.label, value: fmt(row[s.key] || 0), color: SERIES[i] }))}
              />
            );
          }}
        />
        {prev ? (
          <Line type="monotone" dataKey={prev.key} stroke={SERIES[1]} strokeWidth={2} strokeDasharray="5 5" dot={false} activeDot={false} animationDuration={450} />
        ) : null}
        <Area type="monotone" dataKey={cur.key} stroke="none" fill={`url(#${gradientId})`} animationDuration={450} />
        <Line type="monotone" dataKey={cur.key} stroke={SERIES[0]} strokeWidth={2.5} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--color-background-full)' }} animationDuration={450} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

/** DonutChart's ring. */
export function DonutPlot({ data, total, fmt }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart accessibilityLayer={false}>
        <Pie data={data} dataKey="value" nameKey="label" innerRadius="72%" outerRadius="100%" paddingAngle={total ? 2 : 0} stroke="none" animationDuration={450} isAnimationActive>
          {data.map((p, i) => (
            <Cell key={p.label} fill={total ? PARTS[i % PARTS.length] : 'var(--color-chart-track)'} />
          ))}
        </Pie>
        {total ? (
          <Tooltip
            content={({ active, payload }) =>
              active && payload?.length ? (
                <TooltipCard rows={[{ label: payload[0].name, value: `${fmt(payload[0].value)} (${Math.round((payload[0].value / total) * 100)}%)`, color: payload[0].payload.fill }]} />
              ) : null
            }
          />
        ) : null}
      </PieChart>
    </ResponsiveContainer>
  );
}

/** ColumnChart's columns. */
export function ColumnPlot({ rows, fmt, valueLabel, interval }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={rows} margin={{ top: 4, right: 4, bottom: 0, left: 0 }} accessibilityLayer={false}>
        <YAxis width={36} allowDecimals={false} tickCount={4} tickFormatter={compact} tickLine={false} axisLine={false} tick={TICK} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} interval={interval} minTickGap={interval ? 16 : 0} tick={TICK} />
        <Tooltip
          cursor={{ fill: 'var(--color-chart-track)', opacity: 0.5 }}
          content={({ active, payload }) =>
            active && payload?.length ? <TooltipCard title={payload[0].payload.label} rows={[{ label: valueLabel, value: fmt(payload[0].value) }]} /> : null
          }
        />
        <Bar dataKey="value" fill="var(--color-chart-1-active)" radius={[4, 4, 0, 0]} animationDuration={450} />
      </BarChart>
    </ResponsiveContainer>
  );
}
