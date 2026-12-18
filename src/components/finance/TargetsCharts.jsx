'use client';

/**
 * The Targets & Forecast page's two charts (story 14.2, CH-15), moved out of
 * app/finance/targets/page.js unchanged so the page loads recharts only when
 * it draws them (next/dynamic there, with a skeleton in the h-72 box).
 */
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Legend } from 'recharts';

// Chart colours are theme tokens (src/styles/board/theme.css, koott-theme.css).
const C_SALES = 'var(--color-chart-1)';
const C_FORECAST = 'var(--color-accent-700)';
const C_TARGET = 'var(--color-rose-500)';
const GRID = 'var(--color-separator-border)';
const TICK = { fontSize: 11, fill: 'var(--color-text-tertiary)' };
const TOOLTIP = { contentStyle: { borderRadius: 8, border: '1px solid var(--color-separator-border)', background: 'var(--color-background-full)', fontSize: 12 } };

/** Day by day: bars of each day's sales, the month forecast line, the target line. */
export function TargetsDailyChart({ rows, target, money, short }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
        <XAxis dataKey="day" tick={TICK} tickLine={false} axisLine={false} />
        <YAxis yAxisId="s" tickFormatter={short} tick={TICK} tickLine={false} axisLine={false} width={48} />
        <YAxis yAxisId="f" orientation="right" tickFormatter={short} tick={TICK} tickLine={false} axisLine={false} width={52} />
        <Tooltip {...TOOLTIP} formatter={(v, n) => [money(v), n]} labelFormatter={(d) => `Day ${d}`} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar yAxisId="s" dataKey="sales" name="Sales that day" fill={C_SALES} radius={[3, 3, 0, 0]} />
        <Line yAxisId="f" dataKey="forecast" name="Month forecast" stroke={C_FORECAST} strokeWidth={2} dot={false} />
        {target != null && <ReferenceLine yAxisId="f" y={target} stroke={C_TARGET} strokeDasharray="4 4" label={{ value: 'Target', fontSize: 11, fill: C_TARGET, position: 'insideTopRight' }} />}
      </ComposedChart>
    </ResponsiveContainer>
  );
}

/** Month by month: sales bars, forecast line, dashed target line. */
export function TargetsMonthlyChart({ rows, money, short }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
        <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={false} />
        <YAxis tickFormatter={short} tick={TICK} tickLine={false} axisLine={false} width={52} />
        <Tooltip {...TOOLTIP} formatter={(v, n) => [money(v), n]} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="actual" name="Sales" fill={C_SALES} radius={[3, 3, 0, 0]} />
        <Line dataKey="forecast" name="Forecast" stroke={C_FORECAST} strokeWidth={2} />
        <Line dataKey="target" name="Target" stroke={C_TARGET} strokeDasharray="4 4" strokeWidth={2} dot={false} connectNulls />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
