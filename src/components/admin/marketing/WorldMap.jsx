'use client';

import { useEffect, useRef, useState } from 'react';
import { N, SMALL, useWidth } from '@/components/marketing/ui';

/**
 * Custom SVG kept where BoardUI has no chart (D23): the sessions world map
 * and the blog heatmap, both in theme tokens. Each has an accessible name
 * that summarises it; hover shows the kit's tooltip card.
 */

/** A tooltip that follows the pointer (position: fixed). */
export function FloatingTip({ tip }) {
  if (!tip) return null;
  return (
    <div
      role="presentation"
      className="pointer-events-none fixed z-50 flex flex-col gap-0.5 rounded-lg border border-separator-border bg-background-full px-3 py-2 text-caption-1-regular text-text-primary shadow-sm"
      style={{ left: tip.x + 12, top: tip.y - 52 }}
    >
      <span className="text-caption-1-medium">{tip.title}</span>
      <span>{tip.text}</span>
    </div>
  );
}

/** A share 0–1 as a token colour between the track and the series colour. */
export const scaleColor = (t, token = '--color-chart-6-active') =>
  `color-mix(in oklab, var(${token}) ${Math.round(18 + 82 * Math.max(0, Math.min(1, t)))}%, var(--color-chart-track))`;

const summarise = (rows, what = 'sessions') =>
  rows.length
    ? rows
        .slice(0, 5)
        .map((r) => `${r.country} ${N(r.sessions)}`)
        .join(', ') + (rows.length > 5 ? `, and ${rows.length - 5} more` : '')
    : `no ${what} yet`;

/**
 * WorldMap: sessions by country, shaded (mode="choropleth", Traffic) or as
 * bubbles (mode="bubbles", Highlights).
 *   rows: [{ country, sessions }], most first.
 */
export default function WorldMap({ rows = [], mode = 'choropleth', label = 'Sessions by country' }) {
  const ref = useRef(null);
  const W = useWidth(ref, 240);
  const [geo, setGeo] = useState(null);
  const [tip, setTip] = useState(null);
  useEffect(() => {
    let off = false;
    Promise.all([import('d3-geo'), import('topojson-client'), import('world-atlas/countries-110m.json')])
      .then(([d3, topo, world]) => {
        if (off) return;
        const data = world.default || world;
        setGeo({ d3, features: topo.feature(data, data.objects.countries).features.filter((f) => f.properties.name !== 'Antarctica') });
      })
      .catch(() => {});
    return () => {
      off = true;
    };
  }, []);
  const H = Math.round(W * 0.52);
  const name = `${label}: ${summarise(rows)}`;
  if (!geo) return <div ref={ref} role="img" aria-label={name} className="w-full min-w-0 rounded-lg bg-background-tertiary-default" style={{ height: H }} />;

  const projection = geo.d3.geoNaturalEarth1().fitSize([W, H], { type: 'FeatureCollection', features: geo.features });
  const path = geo.d3.geoPath(projection);
  const val = Object.fromEntries(rows.map((r) => [r.country, r.sessions]));
  const mx = Math.max(1, ...rows.map((r) => r.sessions));
  const fill = (v) => (mode === 'choropleth' && v ? scaleColor(Math.sqrt(v / mx)) : 'var(--color-chart-track)');
  const show = (e, title, v) => setTip({ x: e.clientX, y: e.clientY, title, text: `${N(v)} sessions` });

  return (
    <div ref={ref} className="relative w-full min-w-0">
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} preserveAspectRatio="xMidYMid meet" role="img" aria-label={name} className="block h-auto max-w-full">
        {geo.features.map((f) => {
          const v = val[f.properties.name] || 0;
          return (
            <path
              key={f.id || f.properties.name}
              d={path(f)}
              fill={fill(v)}
              stroke="var(--color-background-full)"
              strokeWidth="0.5"
              onMouseMove={(e) => show(e, f.properties.name, v)}
              onMouseLeave={() => setTip(null)}
            />
          );
        })}
        {rows.map((r) => {
          const small = SMALL[r.country];
          const feature = !small && geo.features.find((f) => f.properties.name === r.country);
          const at = small ? projection(small) : feature ? path.centroid(feature) : null;
          if (!at || Number.isNaN(at[0]) || (mode === 'choropleth' && !small)) return null;
          const rad = mode === 'bubbles' ? 3 + Math.sqrt(r.sessions / mx) * 14 : 4;
          return (
            <circle
              key={r.country}
              cx={at[0]}
              cy={at[1]}
              r={rad}
              fill="var(--color-chart-1-active)"
              fillOpacity={mode === 'bubbles' ? 0.6 : 0.9}
              stroke="var(--color-background-full)"
              strokeWidth="1"
              onMouseMove={(e) => show(e, r.country, r.sessions)}
              onMouseLeave={() => setTip(null)}
            />
          );
        })}
      </svg>
      <FloatingTip tip={tip} />
    </div>
  );
}

/** The choropleth's key: 1 → the busiest country's count. */
export function MapScale({ max }) {
  return (
    <div aria-hidden className="flex items-center gap-2 text-caption-1-regular text-text-secondary">
      <span>1</span>
      <span className="h-2 w-20 rounded-full" style={{ background: `linear-gradient(90deg, ${scaleColor(0)}, ${scaleColor(1)})` }} />
      <span className="tabular-nums">{N(max)}</span>
    </div>
  );
}
