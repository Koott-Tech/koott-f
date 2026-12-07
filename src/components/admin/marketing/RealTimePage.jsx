'use client';

import { useMemo, useState } from 'react';
import { StatCard } from '@/components/admin/kit';
import { FIELD, Section } from '@/components/admin/kit/pageUi';
import { N } from '@/components/marketing/ui';
import { liveCount } from '@/components/marketing/liveText';
import { cx } from '@/lib/board/cx';
import AnalyticsPage, { ENV_ONLY, ReportState, TextLink, useAnalytics, useAnalyticsReport } from './AnalyticsFrame';
import { BarList, ColumnChart } from './charts';
import ReportTable from './ReportTable';
import { buildView } from './reportViews';
import useLivePulse, { useVisibleInterval } from './useLivePulse';

/**
 * Real-time (/marketing/real-time): who is on the site now (admin redesign
 * S7.2). Two existing requests, both only while the browser tab is visible:
 * - GET /marketing/live every 10 s (useLivePulse): people active in the last
 *   5 minutes, as on Highlights;
 * - GET /marketing/report/realtime?minutes= every 20 s, as the old
 *   dashboard's Real-time report did: the sessions in the window, the pages
 *   they are on and where they came from.
 * The per-minute chart is worked out here from the sessions' first and last
 * events; no new endpoint.
 */

export const REALTIME_REFRESH_MS = 20_000;
const WINDOWS = [
  [5, 'Last 5 minutes'],
  [15, 'Last 15 minutes'],
  [30, 'Last 30 minutes'],
  [60, 'Last hour'],
];

const minuteLabel = (ms) => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/**
 * Sessions active in each minute of the window: a session counts in every
 * minute between its first and last event in the window.
 */
export function perMinute(rows, minutes, generatedAt) {
  const end = Date.parse(generatedAt) || Date.now();
  const first = Math.floor((end - minutes * 60_000) / 60_000) + 1;
  const last = Math.floor(end / 60_000);
  const out = [];
  for (let m = first; m <= last; m += 1) out.push({ label: minuteLabel(m * 60_000), value: 0 });
  rows.forEach((r) => {
    const a = Math.floor(Date.parse(r.startedAt || r.lastAt) / 60_000);
    const b = Math.floor(Date.parse(r.lastAt) / 60_000);
    for (let m = Math.max(first, a); m <= Math.min(last, b); m += 1) out[m - first].value += 1;
  });
  return out;
}

function ActiveNow() {
  const { env } = useAnalytics();
  const live = useLivePulse(env);
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-separator-border bg-background-full p-4">
      <span className="text-body-regular text-text-secondary">Active now</span>
      <span className="flex items-center gap-2 text-title-1-medium text-text-primary tabular-nums">
        <span className={cx('size-2.5 rounded-full', live.activeNow ? 'bg-state-success-base motion-safe:animate-pulse' : 'bg-chart-neutral')} aria-hidden />
        <span aria-live="polite">{live.loaded ? N(live.activeNow) : '…'}</span>
      </span>
      <span className="text-caption-1-regular text-text-secondary">{live.loaded ? `${liveCount(live.activeNow)} in the last 5 minutes` : 'Checking…'}</span>
    </div>
  );
}

function RealTime({ d, minutes }) {
  const { href } = useAnalytics();
  const view = buildView('realtime', d, {});
  const chart = useMemo(() => perMinute(d.rows || [], d.minutes || minutes, d.generatedAt), [d, minutes]);
  const s = d.summary;
  return (
    <>
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <ActiveNow />
        <StatCard label="Sessions in this window" value={N(s.sessions)} />
        <StatCard label="Visitors" value={N(s.visitors)} />
        <StatCard label="In the booking flow" value={N(s.inBooking)} />
        <StatCard label="Booked" value={N(s.booked)} />
      </div>
      <Section title="Active sessions per minute" id="rt-per-minute" description="Each session counts in every minute between its first and last event.">
        <ColumnChart label="Active sessions per minute" valueLabel="Sessions" rows={chart} height={200} interval="preserveStartEnd" />
      </Section>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <Section title="Pages they are on" id="rt-pages">
          <BarList label="Pages they are on" rows={d.byPage.map((r) => ({ label: r.key, value: r.sessions }))} empty="Nobody on the site in this window." />
        </Section>
        <Section title="Where they came from" id="rt-sources">
          <BarList label="Where they came from" rows={d.byChannel.map((r) => ({ label: r.key, value: r.sessions }))} empty="No sessions in this window." />
        </Section>
      </div>
      <ReportTable label="Sessions right now" cols={view.cols} rows={view.rows} sortKey={view.sortKey} noun="sessions" csvName={`koott-realtime-${(d.generatedAt || '').slice(0, 16)}.csv`} />
      <p className="text-caption-1-regular text-text-secondary">
        Refreshes every 20 seconds while this tab is open. Steps are only what was actually recorded: a session that
        seems to skip a step did something we did not observe, and is not filled in.{' '}
        <TextLink href={href('/marketing/live')}>Open the live feed</TextLink>
      </p>
    </>
  );
}

function RealTimeBody() {
  const [minutes, setMinutes] = useState(15);
  const report = useAnalyticsReport('report/realtime', { extra: `&minutes=${minutes}` });
  useVisibleInterval(report.reload, REALTIME_REFRESH_MS, Boolean(report.data));
  return (
    <>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <select aria-label="Window" className={cx(FIELD, 'w-full sm:w-auto')} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
          {WINDOWS.map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
        {report.updating ? (
          <span role="status" className="text-caption-1-medium text-text-tertiary">
            Updating…
          </span>
        ) : null}
      </div>
      <ReportState report={report}>{(d) => <RealTime d={d} minutes={minutes} />}</ReportState>
    </>
  );
}

export default function RealTimePage() {
  return (
    <AnalyticsPage title="Real-time" description="Who is on the site right now, and what each session has done." controls={ENV_ONLY}>
      <RealTimeBody />
    </AnalyticsPage>
  );
}
