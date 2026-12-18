'use client';

import { useId } from 'react';
import { RiArrowRightDownLine, RiArrowRightUpLine } from '@remixicon/react';
import dynamic from 'next/dynamic';
import { ChartSkeleton } from '@/components/staff/ChartSkeleton';
import { compact, N } from '@/components/marketing/ui';
import { cx } from '@/lib/board/cx';

/**
 * Charts for the /marketing analytics pages (admin redesign S7.2, D23), on
 * recharts in the style of BoardUI's dashboard chart cards and Lead sources:
 * theme tokens for every colour, the kit's tooltip card, and an accessible
 * name that summarises the numbers (or a list that carries them).
 */

export const SERIES = ['var(--color-chart-2-active)', 'var(--color-chart-neutral)'];
export const PARTS = ['var(--color-chart-1-active)', 'var(--color-chart-4-active)', 'var(--color-chart-5-active)', 'var(--color-chart-3-active)'];

export const fmtDay = (s, opts = { day: 'numeric', month: 'short' }) => (s ? new Date(`${s}T00:00:00Z`).toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' }) : '');

// The recharts drawing inside each chart loads when a chart is shown (story
// 14.2, CH-15): chartPlots.jsx holds it. The box, its accessible name and the
// legend stay here, so the box keeps its size and shows a skeleton meanwhile.
const TrendPlot = dynamic(() => import('./chartPlots').then((m) => m.TrendPlot), {
  ssr: false, loading: () => <ChartSkeleton className="h-full" />,
});
const DonutPlot = dynamic(() => import('./chartPlots').then((m) => m.DonutPlot), {
  ssr: false, loading: () => <ChartSkeleton className="h-full rounded-full" />,
});
const ColumnPlot = dynamic(() => import('./chartPlots').then((m) => m.ColumnPlot), {
  ssr: false, loading: () => <ChartSkeleton className="h-full" />,
});

/** Percent change, rounded; null when there is nothing to compare with. */
export function pctChange(now, prev) {
  if (!prev) return null;
  return Math.round((((now || 0) - prev) / prev) * 100);
}

/**
 * ↗ 12% / ↘ 4% against the previous period. Up is success green, down is the
 * error colour; `inverse` when a drop is good news (bounce rate).
 */
export function ChangeTag({ now, prev, inverse = false, showZero = true, className = '' }) {
  if (!prev && !now) return showZero ? <span className={cx('text-caption-1-medium text-text-tertiary', className)}>0%</span> : null;
  if (!prev) return <span className={cx('text-caption-1-medium text-state-success-text', className)}>New</span>;
  const d = pctChange(now, prev);
  if (d === 0) return <span className={cx('text-caption-1-medium text-text-tertiary', className)}>0%</span>;
  const good = inverse ? d < 0 : d > 0;
  const Arrow = d > 0 ? RiArrowRightUpLine : RiArrowRightDownLine;
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-caption-1-medium tabular-nums',
        good ? 'text-state-success-text' : 'text-text-error-primary',
        className,
      )}
    >
      <Arrow className="size-3.5" aria-hidden />
      <span className="sr-only">{d > 0 ? 'up' : 'down'} </span>
      {Math.abs(d)}%
    </span>
  );
}

/** The kit's tooltip card. */
export function TooltipCard({ title, rows }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-separator-border bg-background-full px-3 py-2 text-caption-1-regular text-text-primary shadow-sm">
      {title ? <span className="text-caption-1-medium">{title}</span> : null}
      {rows.map((r) => (
        <span key={r.label} className="flex items-center gap-1.5">
          {r.color ? <span className="size-2 rounded-full" style={{ background: r.color }} aria-hidden /> : null}
          {r.label}: <b className="font-medium tabular-nums">{r.value}</b>
        </span>
      ))}
    </div>
  );
}

/** A legend as a definition-free list of colour dots and labels. */
export function Legend({ items }) {
  return (
    <ul className="flex flex-wrap items-center gap-4 text-caption-1-medium text-text-secondary">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className={cx('size-2 rounded-full', i.dashed && 'ring-1 ring-inset ring-chart-neutral')} style={{ background: i.color }} aria-hidden />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

/**
 * TrendChart: one series per day as a filled area, and optionally a second,
 * dashed line for the previous period (BoardUI's revenue card).
 *   rows: [{ day: 'YYYY-MM-DD', [key]: number }]
 *   series: [{ key, label }] — the first is this period, the second (optional)
 *     the previous one.
 *   label: what the chart shows ("Sessions over time"), for its accessible name.
 */
export function TrendChart({ rows = [], series, label, fmt = N, height = 220 }) {
  const gradientId = useId().replace(/:/g, '');
  const [cur, prev] = series;
  const total = (k) => rows.reduce((t, r) => t + (r[k] || 0), 0);
  const peak = rows.reduce((best, r) => ((r[cur.key] || 0) > (best?.[cur.key] || 0) ? r : best), null);
  const summary = rows.length
    ? [
        `${label}, ${fmtDay(rows[0].day)} to ${fmtDay(rows[rows.length - 1].day)}`,
        `${cur.label}: ${fmt(total(cur.key))} in total`,
        prev ? `${prev.label}: ${fmt(total(prev.key))}` : null,
        peak ? `highest ${fmt(peak[cur.key])} on ${fmtDay(peak.day)}` : null,
      ]
        .filter(Boolean)
        .join('; ')
    : `${label}: no data`;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {prev ? (
        <Legend
          items={[
            { label: cur.label, color: SERIES[0] },
            { label: prev.label, color: SERIES[1], dashed: true },
          ]}
        />
      ) : null}
      <div role="img" aria-label={summary} className="w-full min-w-0" style={{ height }}>
        <TrendPlot rows={rows} series={series} fmt={fmt} gradientId={gradientId} />
      </div>
    </div>
  );
}

/**
 * BarList: ranked rows with a value, a change against the previous period
 * and a bar. It is a list, so the numbers are read out as text.
 *   rows: [{ label, value, prev? }]
 */
export function BarList({ rows = [], label, fmt = N, empty = 'No data yet for this period.', limit }) {
  if (!rows.length) return <p className="text-body-regular text-text-tertiary">{empty}</p>;
  const shown = limit ? rows.slice(0, limit) : rows;
  const mx = Math.max(1, ...rows.map((r) => r.value || 0));
  return (
    <ul aria-label={label} className="flex min-w-0 flex-col gap-3">
      {shown.map((r) => (
        <li key={r.label} className="flex min-w-0 flex-col gap-1.5">
          <div className="flex min-w-0 items-center gap-2 text-body-regular">
            <span className="min-w-0 flex-1 truncate text-text-primary" title={r.label}>
              {r.label}
            </span>
            {r.prev !== undefined ? <ChangeTag now={r.value} prev={r.prev} showZero={false} /> : null}
            <span className="shrink-0 text-body-medium text-text-primary tabular-nums">{fmt(r.value)}</span>
          </div>
          <div aria-hidden className="h-1.5 w-full overflow-hidden rounded-full bg-chart-track">
            <div className="h-full rounded-full bg-chart-1-active" style={{ width: `${Math.max(1.5, ((r.value || 0) / mx) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/**
 * DonutChart: parts of a whole (device split, new vs returning). The legend
 * beside it lists every part with its share and count, so the ring itself is
 * hidden from screen readers.
 *   parts: [{ label, value }]; centerLabel: the word under the total.
 */
export function DonutChart({ parts = [], centerLabel, label, fmt = N }) {
  const total = parts.reduce((t, p) => t + (p.value || 0), 0);
  const data = total ? parts : [{ label: 'None', value: 1 }];
  return (
    <figure aria-label={label} className="flex min-w-0 flex-wrap items-center gap-5">
      <div aria-hidden className="relative size-36 shrink-0">
        <DonutPlot data={data} total={total} fmt={fmt} />
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-title-3-semibold text-text-primary tabular-nums">{fmt(total)}</span>
          <span className="max-w-[80%] text-caption-2-regular text-text-secondary">{centerLabel}</span>
        </div>
      </div>
      <ul className="flex min-w-0 flex-col gap-2.5">
        {parts.map((p, i) => (
          <li key={p.label} className="flex items-start gap-2 text-body-regular">
            <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: PARTS[i % PARTS.length] }} aria-hidden />
            <span className="flex flex-col">
              <span className="text-text-primary">{p.label}</span>
              <span className="text-caption-1-regular text-text-secondary tabular-nums">
                {total ? Math.round((p.value / total) * 100) : 0}% · {fmt(p.value)}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

/**
 * ColumnChart: one column per category (average sessions by weekday).
 *   rows: [{ label, value }]; label: the accessible name's lead.
 *   interval: recharts' tick interval (every label by default; pass
 *   'preserveStartEnd' for many columns, as Real-time's minutes).
 */
export function ColumnChart({ rows = [], label, fmt = N, height = 180, valueLabel = 'Value', interval = 0 }) {
  const summary = rows.length ? `${label}: ${rows.map((r) => `${r.label} ${fmt(r.value)}`).join(', ')}` : `${label}: no data`;
  return (
    <div role="img" aria-label={summary} className="w-full min-w-0" style={{ height }}>
      <ColumnPlot rows={rows} fmt={fmt} valueLabel={valueLabel} interval={interval} />
    </div>
  );
}

/** A sub-panel inside a Section: a small heading, an optional link, the content. */
export function Panel({ title, action, info, className = '', children }) {
  return (
    <div className={cx('flex min-w-0 flex-col gap-3', className)}>
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-body-medium text-text-primary" title={info}>
          {title}
        </h3>
        {action}
      </div>
      {children}
    </div>
  );
}
