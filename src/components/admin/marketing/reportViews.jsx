'use client';

import { useState } from 'react';
import { duration, ELEMENT, INRfull, N } from '@/components/marketing/ui';
import { cx } from '@/lib/board/cx';
import { BarList, TrendChart } from './charts';
import { DIM_NAME } from './reports';
import WorldMap, { FloatingTip, MapScale, scaleColor } from './WorldMap';

/**
 * buildView(name, data, opt) → how one report draws (admin redesign S7.2):
 *   { chart, cols, rows, summary?, sortKey, measures?, measure, note? }
 * or { message } when there is nothing to draw (Search Console not set up).
 * cols: [{ k, h, n (numeric), fmt(v, row), render(row), csv(row),
 * sortValue(row), info, hide: 'md' | 'lg' }] — ReportPage turns them into
 * AdminTable columns and the CSV. Charts are the kit's (charts.jsx).
 */

export const pct = (v, digits = 0) => `${((v || 0) * 100).toFixed(digits)}%`;
const hourLabel = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
export const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const timeCell = (v) =>
  v ? new Date(v).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '—';
const dateCell = (s) =>
  s ? new Date(`${s.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '—';
const buttonName = (id) => ELEMENT[id] || String(id || '').replace(/_/g, ' ');
const dash = (v) => v || '—';

/** One truncated path or link text, full text on hover. */
function Path({ children, href }) {
  const cls = 'inline-block max-w-[260px] truncate align-bottom';
  if (href) {
    return (
      <a href={href} target="_blank" rel="noreferrer" title={String(children)} className={cx(cls, 'text-text-primary hover:text-accent-700 hover:underline')}>
        {children}
      </a>
    );
  }
  return (
    <span className={cls} title={String(children || '')}>
      {children || '—'}
    </span>
  );
}

/** A short row of headline figures above a chart. */
export function Figures({ items }) {
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-2 border-b border-separator-border pb-3">
      {items.map((i) => (
        <div key={i.label} className="flex items-baseline gap-1.5 text-body-regular text-text-secondary">
          <dt className="sr-only">{i.label}</dt>
          <dd className="text-title-3-semibold text-text-primary tabular-nums">{i.value}</dd>
          <span aria-hidden>{i.label}</span>
        </div>
      ))}
    </dl>
  );
}

/** 24 hours × 7 days, the value in each cell (Blog activity by time of day). */
export function Heat24({ cells, fmt, label }) {
  const [tip, setTip] = useState(null);
  const grid = Array.from({ length: 24 }, () => Array(7).fill(0));
  cells.forEach((c) => {
    if (grid[c.hour]) grid[c.hour][c.dow] = c.value || 0;
  });
  const mx = Math.max(1, ...cells.map((c) => c.value || 0));
  let peak = null;
  cells.forEach((c) => {
    if (c.value && (!peak || c.value > peak.value)) peak = c;
  });
  const name = peak ? `${label}: busiest ${WEEKDAY[peak.dow]} ${hourLabel(peak.hour)}, ${fmt(peak.value)}` : `${label}: no data yet`;
  return (
    <div className="min-w-0 overflow-x-auto">
      <div role="img" aria-label={name} className="grid min-w-[560px] gap-0.5" style={{ gridTemplateColumns: '3.25rem repeat(7, minmax(0, 1fr))' }}>
        <span />
        {WEEKDAY.map((d) => (
          <span key={d} className="pb-1 text-center text-caption-1-medium text-text-secondary">
            {d.slice(0, 3)}
          </span>
        ))}
        {grid.map((row, h) => (
          <div key={h} className="contents">
            <span className="pr-1.5 text-right text-caption-2-regular leading-4 text-text-secondary">{hourLabel(h)}</span>
            {row.map((v, d) => {
              const t = v / mx;
              return (
                <span
                  key={d}
                  className={cx('h-4 rounded-[2px] text-center text-caption-2-regular leading-4 tabular-nums', t > 0.6 ? 'text-text-white' : 'text-text-primary')}
                  style={{ background: v ? scaleColor(0.12 + 0.88 * t, '--color-chart-7-active') : 'var(--color-chart-track)' }}
                  onMouseMove={(e) => setTip({ x: e.clientX, y: e.clientY, title: `${WEEKDAY[d]}, ${hourLabel(h)}`, text: fmt(v) })}
                  onMouseLeave={() => setTip(null)}
                >
                  {v ? fmt(v) : ''}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <FloatingTip tip={tip} />
    </div>
  );
}

/** The booking funnel: one bar per step, scaled to the first. */
function Funnel({ rows }) {
  const top = rows[0]?.sessions || 0;
  return (
    <ol aria-label="Booking funnel steps" className="flex min-w-0 flex-col gap-2.5">
      {rows.map((r) => (
        <li key={r.step} className="grid min-w-0 grid-cols-[minmax(0,1fr)_3.5rem_3rem] items-center gap-x-3 gap-y-1 text-caption-1-regular sm:grid-cols-[minmax(7rem,13rem)_minmax(0,1fr)_3.5rem_3rem]">
          <span className="col-span-3 truncate text-text-secondary sm:col-span-1 sm:text-right" title={r.label}>
            {r.label}
          </span>
          <span aria-hidden className="block h-5 overflow-hidden rounded bg-chart-track">
            <span className="block h-full rounded bg-chart-1-active" style={{ width: `${top ? Math.max(0.5, (r.sessions / top) * 100) : 0}%` }} />
          </span>
          <b className="text-right text-body-medium text-text-primary tabular-nums">{N(r.sessions)}</b>
          <span className="text-right text-text-secondary tabular-nums">{r.toPrevious === null ? '' : pct(r.toPrevious)}</span>
        </li>
      ))}
    </ol>
  );
}

const VITAL_TONE = {
  good: 'border-l-state-success-base',
  ok: 'border-l-status-needs-marking-dot',
  poor: 'border-l-border-error-default',
};

/** Stable series per measure, so a re-render doesn't restart the chart. */
const SERIES = new Map();
const seriesFor = (m) => {
  if (!SERIES.has(m.k)) SERIES.set(m.k, [{ key: 'value', label: m.h }]);
  return SERIES.get(m.k);
};

const pick = (measures, k) => measures.find((x) => x.k === k) || measures[0];
const top = (rows, key, n, label) => [...rows].sort((a, b) => b[key] - a[key]).slice(0, n).map((r) => ({ label: label(r), value: r[key] }));

export function buildView(name, d, opt) {
  switch (name) {
    case 'traffic-over-time': {
      const measures = [
        { k: 'pageViews', h: 'Page views', fmt: N }, { k: 'sessions', h: 'Site sessions', fmt: N }, { k: 'visitors', h: 'Unique visitors', fmt: N },
        { k: 'bounceRate', h: 'Bounce rate', fmt: (v) => pct(v), chart: (v) => v * 100, chartFmt: (v) => `${Math.round(v)}%` },
        { k: 'avgDuration', h: 'Avg. session duration', fmt: duration, chartFmt: duration },
      ];
      const m = measures.find((x) => x.k === opt.measure) || measures[1];
      const series = [...d.rows].reverse().map((r) => ({ day: String(r.period).slice(0, 10), value: m.chart ? m.chart(r[m.k]) : r[m.k] }));
      const label = d.grain === 'month'
        ? (s) => new Date(`${s.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
        : d.grain === 'week' ? (s) => `Week of ${dateCell(s)}` : dateCell;
      return {
        measures, measure: m.k,
        chart: <TrendChart label={`${m.h} over time`} rows={series} series={seriesFor(m)} height={280} fmt={m.chartFmt || m.fmt} />,
        cols: [
          { k: 'period', h: 'Date', fmt: label, csv: (r) => r.period },
          { k: 'pageViews', h: 'Page views', n: 1, fmt: N },
          { k: 'sessions', h: 'Site sessions', n: 1, fmt: N, info: 'Visits: activity with no gap longer than 30 minutes.' },
          { k: 'visitors', h: 'Unique visitors', n: 1, fmt: N, info: 'Different browsers (visitors who accepted analytics cookies).' },
          { k: 'bounceRate', h: 'Bounce rate', n: 1, fmt: (v) => pct(v), info: 'Sessions with a single page view.' },
          { k: 'avgDuration', h: 'Avg. session duration', n: 1, fmt: duration },
        ],
        rows: d.rows, summary: d.summary, sortKey: 'period',
      };
    }
    case 'traffic-sources': {
      const measures = [{ k: 'sessions', h: 'Site sessions' }, { k: 'visitors', h: 'Unique visitors' }];
      const m = pick(measures, opt.measure);
      const byCat = {};
      d.rows.forEach((r) => { byCat[r.category] = (byCat[r.category] || 0) + r[m.k]; });
      return {
        measures, measure: m.k,
        chart: <BarList label={`${m.h} by traffic category`} rows={Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([label, value]) => ({ label, value }))} />,
        cols: [
          { k: 'source', h: 'Traffic source', info: 'Where the visit came from (utm_source, referrer or click ID).' },
          { k: 'category', h: 'Traffic category' },
          { k: 'sessions', h: 'Site sessions', n: 1, fmt: N },
          { k: 'visitors', h: 'Unique visitors', n: 1, fmt: N },
        ],
        rows: d.rows, summary: d.summary, sortKey: 'sessions',
      };
    }
    case 'location': {
      const mx = Math.max(1, ...d.countries.map((c) => c.sessions));
      return {
        chart: (
          <div className="mx-auto flex w-full max-w-[760px] flex-col gap-2">
            <WorldMap rows={d.countries} mode="choropleth" />
            <MapScale max={mx} />
          </div>
        ),
        cols: [
          { k: 'city', h: 'City' },
          { k: 'country', h: 'Country' },
          { k: 'pageViews', h: 'Page views', n: 1, fmt: N },
          { k: 'sessions', h: 'Site sessions', n: 1, fmt: N },
          { k: 'visitors', h: 'Unique visitors', n: 1, fmt: N },
        ],
        rows: d.rows, summary: d.summary, sortKey: 'sessions',
      };
    }
    case 'page-visits': {
      const measures = [{ k: 'pageViews', h: 'Page views' }, { k: 'sessions', h: 'Site sessions' }, { k: 'visitors', h: 'Unique visitors' }];
      const m = pick(measures, opt.measure);
      const chart = <BarList label={`Top pages by ${m.h.toLowerCase()}`} rows={top(d.top, m.k, 8, (r) => r.path)} />;
      if (d.group === 'day') {
        return {
          measures, measure: m.k, chart,
          cols: [
            { k: 'period', h: 'Date', fmt: dateCell, csv: (r) => r.period },
            { k: 'sessions', h: 'Site sessions', n: 1, fmt: N },
            { k: 'visitors', h: 'Unique visitors', n: 1, fmt: N },
            { k: 'pagesPerSession', h: 'Avg. pages per session', n: 1, fmt: (v) => (v || 0).toFixed(1) },
            { k: 'avgDuration', h: 'Avg. session duration', n: 1, fmt: duration },
            { k: 'bounceRate', h: 'Bounce rate', n: 1, fmt: (v) => pct(v) },
          ],
          rows: d.rows, summary: d.summary, sortKey: 'period',
        };
      }
      return {
        measures, measure: m.k, chart,
        cols: [
          { k: 'path', h: 'Page path', render: (r) => <Path>{r.path}</Path> },
          { k: 'pageViews', h: 'Page views', n: 1, fmt: N },
          { k: 'sessions', h: 'Site sessions', n: 1, fmt: N },
          { k: 'visitors', h: 'Unique visitors', n: 1, fmt: N },
        ],
        rows: d.rows, summary: d.summary, sortKey: 'sessions',
      };
    }
    case 'button-clicks': {
      const summary = { ...d.summary, ctr: d.summary.visitors ? d.summary.uniqueClicks / d.summary.visitors : 0 };
      const ctr = (r) => (r.visitors ? r.uniqueClicks / r.visitors : 0);
      return {
        chart: <BarList label="Unique clicks by button" rows={d.buttons.map((b) => ({ label: buttonName(b.element), value: b.uniqueClicks }))} />,
        cols: [
          { k: 'element', h: 'Button text', fmt: buttonName },
          { k: 'path', h: 'Page URL from click', render: (r) => <Path>{r.path}</Path> },
          { k: 'target', hide: 'lg', h: 'Link details', info: 'Where the button leads.', render: (r) => <Path>{r.target}</Path> },
          { k: 'visitors', h: 'Unique visitors', n: 1, fmt: N, hide: 'lg', info: 'Everyone who visited the site in this period.' },
          { k: 'uniqueClicks', h: 'Unique clicks', n: 1, fmt: N, info: 'Visitors who clicked the button.' },
          { k: 'ctr', h: 'CTR', n: 1, fmt: (v) => pct(v), sortValue: ctr, render: (r) => pct(ctr(r)), csv: (r) => (r.visitors ? ctr(r).toFixed(4) : '') },
        ],
        rows: d.rows, summary, sortKey: 'uniqueClicks',
      };
    }
    case 'blog-posts': {
      const measures = [{ k: 'views', h: 'Post views' }, { k: 'visitors', h: 'Unique visitors' }];
      const m = pick(measures, opt.measure);
      return {
        measures, measure: m.k,
        chart: <BarList label={`Top posts by ${m.h.toLowerCase()}`} rows={top(d.rows, m.k, 8, (r) => r.title)} />,
        cols: [
          {
            k: 'image', hide: 'lg', h: 'Post image', csv: () => '',
            // The site's unlayered img { height: auto } beats utilities: size inline.
            render: (r) => (r.image
              ? <img src={r.image} alt="" className="rounded-lg object-cover" style={{ width: 48, height: 48 }} />
              : <span aria-hidden className="inline-flex size-12 items-center justify-center rounded-lg bg-accent-50 text-caption-1-semibold text-accent-700">B</span>),
          },
          { k: 'title', h: 'Post title', render: (r) => <Path href={r.path}>{r.title}</Path> },
          { k: 'publishedAt', h: 'Publish date', fmt: dateCell },
          { k: 'views', h: 'Post views', n: 1, fmt: N },
          { k: 'visitors', h: 'Unique visitors', n: 1, fmt: N },
          { k: 'avgReadSeconds', h: 'Avg. read time', n: 1, fmt: duration },
        ],
        rows: d.rows, summary: d.summary, sortKey: 'views',
      };
    }
    case 'blog-time': {
      const measures = [{ k: 'avgSessions', h: 'Avg. sessions by day' }, { k: 'avgVisitors', h: 'Avg. visitors by day' }, { k: 'clicks', h: 'Total clicks' }];
      const m = pick(measures, opt.measure);
      const fmt1 = (v) => (v >= 10 || Number.isInteger(v) ? N(v) : v.toFixed(1));
      return {
        measures, measure: m.k,
        chart: <Heat24 label={m.h} cells={d.cells.map((c) => ({ dow: c.dow, hour: c.hour, value: c[m.k] }))} fmt={fmt1} />,
        cols: [
          { k: 'dow', h: 'Weekday', fmt: (v) => WEEKDAY[v], sortValue: (r) => r.dow },
          { k: 'hour', h: 'Hour', fmt: (v) => hourLabel(v) },
          { k: 'avgSessions', h: 'Avg. sessions by day', n: 1, fmt: fmt1 },
          { k: 'clicks', h: 'Total clicks', n: 1, fmt: N },
          { k: 'avgVisitors', h: 'Avg. visitors by day', n: 1, fmt: fmt1 },
        ],
        rows: d.cells, summary: { avgSessions: d.summary.sessions, clicks: d.summary.clicks }, sortKey: 'avgSessions',
      };
    }
    case 'custom': {
      const dimCols = d.dims.map((k) => ({ k, h: DIM_NAME[k] || k, fmt: (v) => (v == null || v === '' ? '—' : String(v)) }));
      const measures = [{ k: 'sessions', h: 'Sessions' }, { k: 'visitors', h: 'Visitors' }, { k: 'events', h: 'Events' }];
      const m = pick(measures, opt.measure);
      const label = (r) => d.dims.map((k) => r[k] ?? '—').join(' · ') || 'All';
      return {
        measures, measure: m.k,
        chart: <BarList label={`${m.h} by ${d.dims.map((k) => DIM_NAME[k] || k).join(', ') || 'everything'}`} rows={top(d.rows, m.k, 12, label)} empty="Pick a dimension and an event, or widen the dates." />,
        cols: [
          ...(dimCols.length ? dimCols : [{ k: 'all', h: 'All', fmt: () => 'All traffic' }]),
          { k: 'sessions', h: 'Sessions', n: 1, fmt: N, info: 'Distinct sessions — they do not add up across rows.' },
          { k: 'visitors', h: 'Visitors', n: 1, fmt: N },
          { k: 'events', h: 'Events', n: 1, fmt: N, hide: 'md' },
          { k: 'value', h: 'Value', n: 1, fmt: (v) => (v ? INRfull(v) : '—') },
        ],
        rows: d.rows, summary: d.summary, sortKey: 'sessions',
      };
    }
    case 'realtime': {
      return {
        chart: null,
        cols: [
          { k: 'lastAt', h: 'Last seen', fmt: (v) => timeCell(v), csv: (r) => r.lastAt },
          { k: 'session', h: 'Session', fmt: (v) => String(v).slice(0, 8) },
          { k: 'current', h: 'On page now', render: (r) => <Path>{r.current}</Path> },
          { k: 'previous', h: 'Page before', render: (r) => <Path>{r.previous}</Path> },
          { k: 'landing', h: 'Landed on', render: (r) => <Path>{r.landing}</Path>, hide: 'md' },
          { k: 'stage', h: 'Stage' },
          { k: 'pages', h: 'Pages', n: 1, fmt: N },
          { k: 'seconds', h: 'On site', n: 1, fmt: duration },
          { k: 'channel', h: 'Source', fmt: (v, r) => [v || 'unknown', r?.campaign].filter(Boolean).join(' · ') },
          { k: 'device', h: 'Device', fmt: dash, hide: 'md' },
          { k: 'region', h: 'Country', fmt: dash },
        ],
        rows: d.rows, sortKey: 'lastAt',
      };
    }
    case 'campaigns': {
      const measures = [
        { k: 'sessions', h: 'Sessions', fmt: N }, { k: 'bookingStarted', h: 'Booking starts', fmt: N },
        { k: 'bookings', h: 'Bookings', fmt: N }, { k: 'revenue', h: 'Revenue', fmt: INRfull },
      ];
      const m = pick(measures, opt.measure);
      return {
        measures, measure: m.k,
        chart: <BarList label={`${m.h} by campaign`} rows={top(d.rows, m.k, 10, (r) => r.campaign)} fmt={m.fmt} />,
        note: d.untagged > 0
          ? `${N(d.untagged)} sessions arrived without a campaign tag and are not in this report — direct visits, and any link that went out without utm parameters.`
          : null,
        cols: [
          { k: 'campaign', h: 'Campaign' },
          { k: 'source', h: 'Source' },
          { k: 'category', h: 'Category', hide: 'md' },
          { k: 'sessions', h: 'Sessions', n: 1, fmt: N },
          { k: 'visitors', h: 'Visitors', n: 1, fmt: N, hide: 'lg' },
          { k: 'bookingStarted', h: 'Booking starts', n: 1, fmt: N },
          { k: 'checkoutStarted', h: 'Checkout', n: 1, fmt: N, hide: 'lg' },
          { k: 'bookings', h: 'Bookings', n: 1, fmt: N, info: 'Paid and verified on the server.' },
          { k: 'conversion', h: 'Sessions → booking', n: 1, fmt: (v) => pct(v, 1) },
          { k: 'revenue', h: 'Revenue', n: 1, fmt: INRfull },
          { k: 'prevSessions', h: 'Sessions (previous)', n: 1, fmt: N, hide: 'md' },
        ],
        rows: d.rows, summary: d.summary, sortKey: 'sessions',
      };
    }
    case 'technical': {
      const unit = (metric, v) => (v == null ? '—' : metric === 'CLS' ? v.toFixed(3) : `${N(v)} ms`);
      return {
        chart: (
          <div className="flex min-w-0 flex-col gap-4">
            {d.metrics.length === 0 ? (
              <p className="text-body-regular text-text-tertiary">No Core Web Vitals recorded yet for this period.</p>
            ) : (
              <ul className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {d.metrics.map((m) => {
                  const tone = m.goodRate >= 0.75 ? 'good' : m.goodRate >= 0.5 ? 'ok' : 'poor';
                  return (
                    <li key={m.metric} className={cx('flex flex-col gap-0.5 rounded-xl border border-l-4 border-separator-border p-3', VITAL_TONE[tone])}>
                      <span className="text-caption-1-medium text-text-secondary">{m.metric}</span>
                      <span className="text-title-2-semibold text-text-primary tabular-nums">{unit(m.metric, m.p75)}</span>
                      <span className="text-caption-1-regular text-text-secondary">75th percentile · {N(m.samples)} samples</span>
                      <span className="text-caption-1-regular text-text-secondary">{pct(m.goodRate)} rated good</span>
                    </li>
                  );
                })}
              </ul>
            )}
            {d.note ? <p className="text-caption-1-regular text-text-tertiary">{d.note}</p> : null}
            {d.errors.length > 0 ? (
              <div className="flex flex-col gap-3 border-t border-separator-border pt-4">
                <h3 className="text-body-medium text-text-primary">Errors visitors hit</h3>
                <BarList label="Errors visitors hit" rows={d.errors.slice(0, 8).map((e) => ({ label: `${e.code} (${e.event.replace(/_/g, ' ')})`, value: e.events }))} />
              </div>
            ) : null}
          </div>
        ),
        cols: [
          { k: 'metric', h: 'Metric' },
          { k: 'pageGroup', h: 'Page group' },
          { k: 'device', h: 'Device' },
          { k: 'samples', h: 'Samples', n: 1, fmt: N },
          { k: 'p50', h: 'Median', n: 1, fmt: (v, r) => unit(r.metric, v), hide: 'lg' },
          { k: 'p75', h: '75th pct', n: 1, fmt: (v, r) => unit(r.metric, v), info: 'The number Google grades on.' },
          { k: 'p95', h: '95th pct', n: 1, fmt: (v, r) => unit(r.metric, v), hide: 'lg' },
          { k: 'good', h: 'Good', n: 1, fmt: N },
          { k: 'poor', h: 'Poor', n: 1, fmt: N },
        ],
        rows: d.rows, sortKey: 'samples',
      };
    }
    case 'journeys': {
      const shown = d.rows.length;
      return {
        chart: (
          <div className="flex min-w-0 flex-col gap-3">
            <Figures
              items={[
                { label: 'sessions match', value: N(d.total) },
                { label: `of the ${N(shown)} shown booked`, value: N(d.rows.filter((r) => r.booked).length) },
                { label: 'started booking and did not finish', value: N(d.rows.filter((r) => r.furthest >= 3 && !r.booked).length) },
              ]}
            />
            <p className="text-caption-1-regular text-text-secondary">
              Sessions are anonymous — no name, email or phone is recorded against them. Open a row to see its
              timeline. Only visitors who accepted analytics cookies appear here.
            </p>
          </div>
        ),
        cols: [
          { k: 'startedAt', h: 'Started', fmt: (v) => timeCell(v), csv: (r) => r.startedAt },
          { k: 'session', h: 'Session', fmt: (v) => String(v).slice(0, 8) },
          { k: 'channel', h: 'Came from', fmt: (v, r) => [v || 'unknown', r?.campaign].filter(Boolean).join(' · ') },
          { k: 'landing', h: 'Landed on', render: (r) => <Path>{r.landing}</Path> },
          { k: 'pageViews', h: 'Pages', n: 1, fmt: N, hide: 'lg' },
          { k: 'seconds', h: 'Length', n: 1, fmt: duration },
          { k: 'stage', h: 'Got as far as' },
          { k: 'booked', h: 'Booked', fmt: (v) => (v ? 'Yes' : '—') },
          { k: 'device', h: 'Device', fmt: dash },
          { k: 'region', h: 'Country', fmt: dash },
        ],
        rows: d.rows, sortKey: 'startedAt',
      };
    }
    case 'booking-funnel': {
      const stopped = d.stopped || [];
      const worst = stopped[0];
      return {
        chart: (
          <div className="flex min-w-0 flex-col gap-4">
            <Figures
              items={[
                { label: 'started booking', value: N(d.summary.entered) },
                { label: 'paid', value: N(d.summary.completed) },
                { label: 'of those who started', value: pct(d.summary.conversion, 1) },
                { label: 'did not finish', value: N(d.summary.abandoned) },
              ]}
            />
            <Funnel rows={d.rows} />
            {stopped.length > 0 ? (
              <div className="flex flex-col gap-2 border-t border-separator-border pt-4">
                <h3 className="text-body-medium text-text-primary">Where sessions stopped</h3>
                <p className="text-caption-1-regular text-text-secondary">
                  The furthest step each session reached, counted once. Sessions still in progress at the end of the
                  period are counted here too{worst ? `; most stopped at “${worst.label}”.` : '.'}
                </p>
                <BarList label="Where sessions stopped" rows={stopped.map((r) => ({ label: r.label, value: r.sessions }))} />
              </div>
            ) : null}
          </div>
        ),
        cols: [
          { k: 'label', h: 'Step' },
          { k: 'sessions', h: 'Sessions', n: 1, fmt: N, info: 'Sessions that reached this step at least once.' },
          { k: 'visitors', h: 'Visitors', n: 1, fmt: N },
          { k: 'toPrevious', h: 'From the step above', n: 1, fmt: (v) => (v === null ? '—' : pct(v)), info: 'Sessions here ÷ sessions at the step above. Above 100% means sessions skipped that step.' },
          { k: 'ofEntry', h: 'Of all who entered', n: 1, fmt: (v) => pct(v) },
          { k: 'dropped', h: 'Lost here', n: 1, fmt: (v) => (v === null ? '—' : N(v)) },
          { k: 'prevSessions', h: 'Previous period', n: 1, fmt: N },
        ],
        rows: d.rows, sortKey: 'order',
      };
    }
    case 'therapist-performance': {
      const measures = [
        { k: 'revenue', h: 'Revenue', fmt: INRfull }, { k: 'bookings', h: 'Bookings', fmt: N },
        { k: 'profileViews', h: 'Profile views', fmt: N }, { k: 'bookingStarted', h: 'Booking starts', fmt: N },
      ];
      const m = pick(measures, opt.measure);
      return {
        measures, measure: m.k,
        chart: <BarList label={`${m.h} by therapist`} rows={top(d.rows, m.k, 10, (r) => r.name)} fmt={m.fmt} />,
        cols: [
          { k: 'name', h: 'Therapist' },
          { k: 'profileViews', h: 'Profile views', n: 1, fmt: N, info: 'Only visitors who accepted analytics cookies.' },
          { k: 'visitors', h: 'Unique visitors', n: 1, fmt: N },
          { k: 'bookingStarted', h: 'Booking starts', n: 1, fmt: N },
          { k: 'checkoutStarted', h: 'Reached checkout', n: 1, fmt: N },
          { k: 'bookings', h: 'Bookings', n: 1, fmt: N, info: 'Paid bookings from the payments table — everyone, not only visitors who accepted cookies.' },
          { k: 'revenue', h: 'Revenue', n: 1, fmt: INRfull },
          { k: 'prevBookings', h: 'Bookings (previous)', n: 1, fmt: N, hide: 'md' },
        ],
        rows: d.rows, summary: d.summary, sortKey: 'revenue',
      };
    }
    case 'search-queries': {
      if (!d.configured) return { message: 'Connect Google Search Console to see this report: set SEARCH_CONSOLE_SITE_URL on the backend and add the Google service account as a user on the Search Console property.' };
      if (d.error) return { message: `Search Console: ${d.error}` };
      const measures = [{ k: 'clicks', h: 'Clicks' }, { k: 'impressions', h: 'Impressions' }];
      const m = pick(measures, opt.measure);
      return {
        measures, measure: m.k,
        chart: <BarList label={`Top search queries by ${m.h.toLowerCase()}`} rows={top(d.rows, m.k, 8, (r) => r.query)} />,
        cols: [
          { k: 'query', h: 'Search query' },
          { k: 'impressions', h: 'Impressions', n: 1, fmt: N, info: 'Times the site appeared in Google results for the query.' },
          { k: 'clicks', h: 'Clicks', n: 1, fmt: N },
          { k: 'ctr', h: 'CTR', n: 1, fmt: (v) => pct(v, 1) },
          { k: 'position', h: 'Avg. position', n: 1, fmt: (v) => (v ?? 0).toString() },
        ],
        rows: d.rows, summary: d.summary, sortKey: 'clicks',
      };
    }
    default:
      return { message: 'Unknown report.' };
  }
}
