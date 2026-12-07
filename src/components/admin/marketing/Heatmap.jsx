'use client';

import { useState } from 'react';
import { N, slotLabel, WEEK } from '@/components/marketing/ui';
import { FloatingTip, scaleColor } from './WorldMap';

const LEVELS = [0.15, 0.35, 0.55, 0.78, 1];
const level = (v, mx) => (v ? LEVELS[Math.min(4, Math.floor((v / mx) * 4.999))] : 0);
const cellColor = (t) => (t ? scaleColor(t, '--color-chart-7-active') : 'var(--color-chart-track)');

/**
 * Heatmap: post views by weekday and two-hour slot (custom SVG-free grid,
 * D23). `grid` is [7 days (Sun first)][12 slots], as /marketing/highlights
 * gives blog.heatmap. Its accessible name says where the peak is.
 */
export default function Heatmap({ grid, label = 'Post views by time of day', unit = 'views' }) {
  const [tip, setTip] = useState(null);
  const mx = Math.max(1, ...grid.flat());
  let peak = null;
  grid.forEach((day, dow) => day.forEach((v, slot) => {
    if (v && (!peak || v > peak.v)) peak = { v, dow, slot };
  }));
  const name = peak
    ? `${label}: busiest ${WEEK[peak.dow]} ${slotLabel(peak.slot)}, ${N(peak.v)} ${unit}`
    : `${label}: no ${unit} yet`;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div role="img" aria-label={name} className="grid gap-0.5" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr)) 3rem' }}>
        {Array.from({ length: 12 }, (_, slot) => (
          <div key={slot} className="contents">
            {WEEK.map((w, dow) => (
              <span
                key={w}
                className="h-3 rounded-[2px]"
                style={{ background: cellColor(level(grid[dow]?.[slot] || 0, mx)) }}
                onMouseMove={(e) => setTip({ x: e.clientX, y: e.clientY, title: `${w}, ${slotLabel(slot)}`, text: `${N(grid[dow]?.[slot] || 0)} ${unit}` })}
                onMouseLeave={() => setTip(null)}
              />
            ))}
            <span className="pl-1 text-caption-2-regular leading-3 text-text-secondary">{slotLabel(slot)}</span>
          </div>
        ))}
        {WEEK.map((w) => (
          <span key={w} className="pt-1 text-center text-caption-2-medium text-text-secondary">
            {w}
          </span>
        ))}
        <span />
      </div>
      <div aria-hidden className="flex items-center gap-2 text-caption-1-regular text-text-tertiary">
        <span>0</span>
        <span className="flex h-1.5 w-24 overflow-hidden rounded-full">
          {LEVELS.map((t) => (
            <span key={t} className="flex-1" style={{ background: cellColor(t) }} />
          ))}
        </span>
        <span className="tabular-nums">{N(mx)}</span>
      </div>
      <FloatingTip tip={tip} />
    </div>
  );
}
