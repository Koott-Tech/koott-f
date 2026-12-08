'use client';

import { RiArrowDownLine, RiArrowUpLine, RiSubtractLine } from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';

const W = 96;
const H = 32;
const PAD = 2;

// A tiny line chart of `series`, oldest first. Colour comes from the parent's
// text colour (currentColor), which is a theme token.
export function Sparkline({ series, className = '' }) {
  if (!Array.isArray(series) || series.length < 2) return null;
  const min = Math.min(...series);
  const max = Math.max(...series);
  const span = max - min || 1;
  const step = (W - PAD * 2) / (series.length - 1);
  const points = series
    .map((v, i) => `${(PAD + i * step).toFixed(2)},${(H - PAD - ((v - min) / span) * (H - PAD * 2)).toFixed(2)}`)
    .join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden className={className} data-testid="sparkline">
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function formatChange(change) {
  const abs = Math.abs(change);
  const text = Number.isInteger(abs) ? String(abs) : abs.toFixed(1);
  return `${change > 0 ? '+' : change < 0 ? '−' : ''}${text}%`;
}

// value: what to show ("₹1,20,000", 42). change: percent vs the previous
// period (number; positive is up). invert: true when a drop is good news
// (e.g. no-shows), which swaps the colours, not the arrow. hint: an optional
// line under the value ("32% margin"). valueClassName: e.g. a token text
// colour for a figure that is good or bad on its own (a net loss).
export default function StatCard({
  label,
  value,
  change,
  changeLabel = 'vs previous period',
  series,
  invert = false,
  hint,
  valueClassName = 'text-text-primary',
  className = '',
}) {
  const hasChange = typeof change === 'number' && Number.isFinite(change);
  const dir = !hasChange || change === 0 ? 'flat' : change > 0 ? 'up' : 'down';
  const good = dir === 'flat' ? null : (dir === 'up') !== invert;
  const color = good === null ? 'neutral' : good ? 'lime' : 'rose';
  const Arrow = dir === 'up' ? RiArrowUpLine : dir === 'down' ? RiArrowDownLine : RiSubtractLine;
  const lineClass = good === null ? 'text-text-secondary' : good ? 'text-status-lime-text' : 'text-status-rose-text';

  return (
    <div className={`flex flex-col gap-2 rounded-xl border border-separator-border bg-background-full p-4 ${className}`.trim()}>
      <span className="text-body-regular text-text-secondary">{label}</span>
      <div className="flex items-end justify-between gap-3">
        <span className={`min-w-0 break-words text-title-1-medium tabular-nums ${valueClassName}`}>{value}</span>
        {series ? <Sparkline series={series} className={lineClass} /> : null}
      </div>
      {hint ? <span className="text-caption-1-regular text-text-secondary">{hint}</span> : null}
      {hasChange ? (
        <div className="flex items-center gap-2">
          <Chip color={color} data-direction={dir}>
            <Arrow className="size-3.5" aria-hidden />
            <span className="sr-only">{dir === 'up' ? 'Up' : dir === 'down' ? 'Down' : 'No change'} </span>
            {formatChange(change)}
          </Chip>
          <span className="text-caption-1-medium text-text-secondary">{changeLabel}</span>
        </div>
      ) : null}
    </div>
  );
}
