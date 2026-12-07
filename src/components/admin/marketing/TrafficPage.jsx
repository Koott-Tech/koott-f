'use client';

import { useMemo, useState } from 'react';
import { RiArrowLeftSLine, RiArrowRightSLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { StatCard } from '@/components/admin/kit';
import { Section } from '@/components/admin/kit/pageUi';
import { N, WEEK } from '@/components/marketing/ui';
import AnalyticsPage, { ReportState, TextLink, useAnalytics, useAnalyticsReport } from './AnalyticsFrame';
import { reportHref } from './analyticsRange';
import { BarList, ColumnChart, DonutChart, pctChange, TrendChart } from './charts';
import WorldMap, { MapScale } from './WorldMap';

/**
 * Traffic (/marketing/traffic): sessions and visitors for the shared range,
 * as a kit page (admin redesign S7.2). Data: GET /marketing/traffic
 * (koott-b marketingController): sessions, prevSessions, visitors,
 * prevVisitors, sessionsOverTime [{ day, sessions, previous }], sources,
 * avgByDay [{ dow, avg }], newVsReturning, devices [{ device, sessions }],
 * countries [{ country, sessions }], insights [{ kind, path, before, now }].
 */

export const COUNTRIES_PER_PAGE = 6;
const DEVICE_LABEL = { mobile: 'Mobile', desktop: 'Desktop', tablet: 'Tablet' };

function ReportLink({ name }) {
  const { sel } = useAnalytics();
  return <TextLink href={reportHref(name, sel)}>View report</TextLink>;
}

function Pager({ label, page, pages, onChange }) {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-2" role="group" aria-label={label}>
      <Button variant="secondary" size="small" iconOnly leadingIcon={RiArrowLeftSLine} aria-label={`Previous ${label.toLowerCase()}`} disabled={page === 0} onClick={() => onChange(page - 1)} />
      <span className="text-caption-1-medium text-text-secondary tabular-nums">
        {page + 1} of {pages}
      </span>
      <Button variant="secondary" size="small" iconOnly leadingIcon={RiArrowRightSLine} aria-label={`Next ${label.toLowerCase()}`} disabled={page >= pages - 1} onClick={() => onChange(page + 1)} />
    </div>
  );
}

function Countries({ countries }) {
  const [page, setPage] = useState(0);
  const pages = Math.ceil(countries.length / COUNTRIES_PER_PAGE);
  const shown = countries.slice(page * COUNTRIES_PER_PAGE, (page + 1) * COUNTRIES_PER_PAGE);
  const max = Math.max(1, ...countries.map((c) => c.sessions));
  return (
    <Section title="Sessions by country" id="tr-countries" actions={<ReportLink name="location" />}>
      <div className="grid min-w-0 gap-6 md:grid-cols-5">
        <div className="flex min-w-0 flex-col gap-2 md:col-span-3">
          <WorldMap rows={countries} mode="choropleth" />
          <MapScale max={max} />
        </div>
        <div className="flex min-w-0 flex-col gap-3 md:col-span-2">
          <BarList label="Countries" rows={shown.map((c) => ({ label: c.country, value: c.sessions }))} empty="No sessions yet." />
          <Pager label="Countries" page={page} pages={pages} onChange={setPage} />
        </div>
      </div>
    </Section>
  );
}

function Insights({ insights }) {
  const [i, setI] = useState(0);
  const insight = insights[i];
  return (
    <Section title="Traffic insights" id="tr-insights">
      {insight ? (
        <div className="flex flex-col gap-3">
          <p className="text-body-regular text-text-primary" aria-live="polite">
            Traffic to this page {insight.kind === 'drop' ? 'dropped' : 'grew'} significantly in this period:{' '}
            <b className="break-all font-medium">{insight.path}</b> ({N(insight.before)} → {N(insight.now)} sessions).
          </p>
          <Pager label="Insights" page={i} pages={insights.length} onChange={setI} />
        </div>
      ) : (
        <p className="text-body-regular text-text-tertiary">No big changes in traffic this period.</p>
      )}
    </Section>
  );
}

function Traffic({ d }) {
  const { dates, env } = useAnalytics();
  // Pagers start again on a new range.
  const rk = `${dates.from}|${dates.to}|${env}`;
  const compare = dates.compare !== 'none';
  // Stable props, so a re-render doesn't restart the charts' animation.
  const series = useMemo(
    () =>
      compare
        ? [
            { key: 'sessions', label: 'This period' },
            { key: 'previous', label: dates.compare === 'year' ? 'Same period last year' : 'Previous period' },
          ]
        : [{ key: 'sessions', label: 'Sessions' }],
    [compare, dates.compare],
  );
  const devices = useMemo(
    () => d.devices.map((x, idx) => ({ label: DEVICE_LABEL[x.device] || ['Mobile', 'Desktop', 'Tablet'][idx] || x.device, value: x.sessions })),
    [d.devices],
  );
  const byDay = useMemo(() => d.avgByDay.map((r) => ({ label: WEEK[r.dow], value: Math.round(r.avg * 10) / 10 })), [d.avgByDay]);
  const visitorParts = useMemo(
    () => [
      { label: 'New', value: d.newVsReturning.new },
      { label: 'Returning', value: d.newVsReturning.returning },
    ],
    [d.newVsReturning],
  );
  return (
    <>
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
        <StatCard label="Site sessions" value={N(d.sessions)} change={compare ? pctChange(d.sessions, d.prevSessions) ?? undefined : undefined} />
        <StatCard label="Unique visitors" value={N(d.visitors)} change={compare ? pctChange(d.visitors, d.prevVisitors) ?? undefined : undefined} />
      </div>
      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4 xl:col-span-2">
          <Section title="Sessions over time" id="tr-over-time" actions={<ReportLink name="traffic-over-time" />}>
            <TrendChart label="Sessions over time" rows={d.sessionsOverTime} series={series} height={240} />
          </Section>
          <div className="grid min-w-0 gap-4 md:grid-cols-2">
            <Section title="New vs returning visitors" id="tr-new-returning">
              <DonutChart
                label="New vs returning visitors"
                centerLabel="Unique visitors"
                parts={visitorParts}
              />
            </Section>
            <Section title="Sessions by device" id="tr-devices">
              <DonutChart label="Sessions by device" centerLabel="Site sessions" parts={devices} />
            </Section>
          </div>
          <Countries key={rk} countries={d.countries} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Section title="Sessions by source and category" id="tr-sources" actions={<ReportLink name="traffic-sources" />}>
            <BarList label="Sessions by source and category" rows={d.sources.map((r) => ({ label: r.label, value: r.sessions, prev: compare ? r.prev : undefined }))} />
          </Section>
          <Section title="Avg. sessions by day" id="tr-by-day">
            <ColumnChart label="Average sessions by day of the week" valueLabel="Avg. sessions" rows={byDay} />
          </Section>
          <Insights key={rk} insights={d.insights} />
        </div>
      </div>
    </>
  );
}

function TrafficBody() {
  const report = useAnalyticsReport('traffic');
  return (
    <>
      {report.updating ? (
        <p role="status" className="text-caption-1-medium text-text-tertiary">
          Updating…
        </p>
      ) : null}
      <ReportState report={report}>{(d) => <Traffic d={d} />}</ReportState>
    </>
  );
}

export default function TrafficPage() {
  return (
    <AnalyticsPage title="Traffic" description="Where visits come from, on which devices, and when.">
      <TrafficBody />
    </AnalyticsPage>
  );
}
