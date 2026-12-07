'use client';

import { useEffect, useMemo } from 'react';
import { RiPieChartLine, RiRefreshLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Skeleton } from '@/components/board/base/skeleton/skeleton';
import BoardRoot from '@/components/admin/BoardRoot';
import { AdminTable, FilterPanel, FilterPanelButton, StatCard, staticList, textColumn, useCachedLoad, useUrlFilters } from '@/components/admin/kit';
import { formatIndianNumber, formatInr, formatRange } from '@/components/admin/home/homeFormat';
import { cx } from '@/lib/board/cx';
import LeadSourcesChart from './LeadSourcesChart';
import {
  LEAD_SOURCES_CACHE,
  LEAD_SOURCES_SCHEMA,
  LEAD_SOURCES_VIEWS_PAGE,
  bookingChannelRows,
  chartData,
  effectiveRange,
  exportUrlFor,
  fetchLeadSources,
  leadSourcesFilterConfig,
  pct,
  previousRange,
  rangeLabel,
  rangeQuery,
  sourceRows,
  statCards,
} from './leadSourcesData';

const CARD = 'flex min-w-0 flex-col gap-3 rounded-xl border border-separator-border bg-background-full p-4';
const NOTE =
  'Where they first found us: Koott’s own tracking (utm tags, Facebook / Google click ids, the site they came from). “Not tracked”: before tracking, by phone, or with tracking blocked.';

const num = (v) => <span className="tabular-nums">{formatIndianNumber(v)}</span>;

/** A right-aligned number column. */
const endColumn = (key, header, opts) => {
  const col = textColumn(key, header, opts);
  return { ...col, meta: { ...col.meta, align: 'end' } };
};

const SOURCE_COLUMNS = [
  textColumn('label', 'Source', { className: 'min-w-40', format: (v) => <span className="text-body-medium text-text-primary">{v}</span> }),
  endColumn('leads', 'Leads', { className: 'w-24', format: num }),
  endColumn('contacted', 'Contacted', { className: 'w-28', format: num }),
  endColumn('converted', 'Converted', { className: 'w-28', format: num }),
  endColumn('lost', 'Lost', { className: 'w-20', format: num }),
  endColumn('paying', 'Paying', { className: 'w-24', format: (v) => <span className="text-body-medium tabular-nums">{formatIndianNumber(v)}</span> }),
  endColumn('rate', 'Lead → paying', { className: 'w-32 whitespace-nowrap' }),
];

/** A small report table in BoardUI's table style; scrolls sideways inside its card on phones. */
function ReportTable({ id, title, description, columns, rows, empty, rowKey }) {
  return (
    <section aria-labelledby={id} className={CARD}>
      <div className="flex flex-col gap-0.5">
        <h2 id={id} className="text-body-medium text-text-primary">
          {title}
        </h2>
        {description ? <p className="text-caption-1-regular text-text-secondary">{description}</p> : null}
      </div>
      <div className="-mx-4 overflow-x-auto">
        <table className="bui-table" aria-labelledby={id}>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col" className={cx(c.end && 'text-end', c.className)}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((r) => (
                <tr key={rowKey(r)}>
                  {columns.map((c) => (
                    <td key={c.key} className={cx(c.end && 'text-end tabular-nums', c.className)}>
                      {c.render ? c.render(r) : r[c.key]}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length} className="py-6 text-center text-text-secondary">
                  {empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function BookingChannels({ list }) {
  const { rows, totals } = bookingChannelRows(list);
  return (
    <ReportTable
      id="lead-sources-bookings"
      title="Paid bookings by channel"
      description={`Every paid booking in this period, leads or not, by where the client first found us.${
        rows.length ? ` ${formatIndianNumber(totals.bookings)} bookings · ${formatInr(totals.revenue)}` : ''
      }`}
      rows={rows}
      rowKey={(r) => r.label}
      empty="No paid bookings in this period."
      columns={[
        {
          key: 'label',
          header: 'Channel',
          className: 'min-w-44',
          render: (b) => (
            <span className="flex min-w-0 flex-col gap-1">
              <span className={b.channel ? 'text-body-medium text-text-primary' : 'text-text-secondary'}>{b.label}</span>
              <span aria-hidden className="h-1.5 w-full max-w-56 overflow-hidden rounded-full bg-chart-track">
                <span className="block h-full rounded-full bg-chart-1" style={{ width: `${Math.round(b.bar * 1000) / 10}%` }} />
              </span>
            </span>
          ),
        },
        { key: 'bookings', header: 'Bookings', end: true, render: (b) => formatIndianNumber(b.bookings) },
        { key: 'clients', header: 'Clients', end: true, render: (b) => formatIndianNumber(b.clients) },
        { key: 'revenue', header: 'Revenue', end: true, className: 'whitespace-nowrap', render: (b) => formatInr(b.revenue) },
        { key: 'share', header: 'Share', end: true },
      ]}
    />
  );
}

function LeadChannels({ list }) {
  return (
    <ReportTable
      id="lead-sources-channels"
      title="Leads by channel"
      description={NOTE}
      rows={list || []}
      rowKey={(r) => r.label}
      empty="No leads in this period."
      columns={[
        { key: 'label', header: 'Channel', className: 'min-w-44', render: (c) => <span className={c.channel ? 'text-body-medium text-text-primary' : 'text-text-secondary'}>{c.label}</span> },
        { key: 'leads', header: 'Leads', end: true, render: (c) => formatIndianNumber(c.leads) },
        { key: 'contacted', header: 'Contacted', end: true, render: (c) => formatIndianNumber(c.contacted) },
        { key: 'converted', header: 'Converted', end: true, render: (c) => formatIndianNumber(c.converted) },
        { key: 'paying', header: 'Paying', end: true, render: (c) => formatIndianNumber(c.paying) },
        { key: 'rate', header: 'Lead → paying', end: true, className: 'whitespace-nowrap', render: (c) => pct(c.paying, c.leads) },
      ]}
    />
  );
}

function LostReasons({ list }) {
  const rows = list || [];
  return (
    <section aria-labelledby="lead-sources-lost" className={CARD}>
      <h2 id="lead-sources-lost" className="text-body-medium text-text-primary">
        Why leads were lost
      </h2>
      {rows.length ? (
        <ul className="flex flex-col divide-y divide-border-table">
          {rows.map((r) => (
            <li key={r.reason} className="flex items-baseline justify-between gap-3 py-1.5 text-body-regular">
              <span className="min-w-0 break-words text-text-primary">{r.reason}</span>
              <span className="shrink-0 text-body-medium text-text-primary tabular-nums">{formatIndianNumber(r.count)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body-regular text-text-secondary">No lost leads in this period.</p>
      )}
    </section>
  );
}

function ReportSkeleton() {
  return (
    <div role="status" aria-label="Loading the report" className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}

/**
 * LeadSourcesPage: /admin/lead-sources and /marketing/lead-sources (admin
 * redesign Phase 5; was components/marketing/LeadSourcesReport.jsx). A
 * report over a date range kept in the URL (?period=30 | 365, or
 * ?period=custom&from=&to=; the default is the last 90 days), with saved
 * views. Stat cards compare with the same number of days before; a chart
 * of leads by source; the per-source table (CSV: GET /leads/sources with
 * format=csv); paid bookings and leads by channel and why leads were lost
 * (on screen only; the CSV has the per-source table). One request per
 * range, kept 30 s, and one for the period before once the first is in.
 * Admin, Operations and Marketing may call everything it uses. Must sit
 * inside <Suspense>; wraps itself in its own BoardRoot.
 */
export default function LeadSourcesPage() {
  return (
    <BoardRoot>
      <LeadSourcesBody />
    </BoardRoot>
  );
}

function LeadSourcesBody() {
  const f = useUrlFilters(LEAD_SOURCES_SCHEMA);
  const { params, filters, setFilters } = f;
  const range = useMemo(() => effectiveRange(params), [params]);
  const before = useMemo(() => previousRange(range), [range]);
  const config = useMemo(() => leadSourcesFilterConfig(params), [params]);

  // Dates left over from Custom dates once another period is picked: drop them,
  // so the URL and a saved view say only what is shown.
  const stale = filters.period !== 'custom' && Boolean(filters.range.from || filters.range.to);
  useEffect(() => {
    if (stale) setFilters({ range: { from: '', to: '' } });
  }, [stale, setFilters]);

  const key = rangeQuery(range);
  const report = useCachedLoad(LEAD_SOURCES_CACHE, key, () => fetchLeadSources(range).then((d) => ({ ...d, key })));
  const fresh = report.data?.key === key ? report.data : null;
  const beforeKey = rangeQuery(before);
  const earlier = useCachedLoad(LEAD_SOURCES_CACHE, beforeKey, () => fetchLeadSources(before).then((d) => ({ ...d, key: beforeKey })), {
    enabled: Boolean(fresh),
  });
  const previous = earlier.data?.key === beforeKey ? earlier.data : null;

  const shown = fresh || report.data;
  const rows = useMemo(() => sourceRows(shown?.sources), [shown]);
  const chart = useMemo(() => chartData(shown?.sources), [shown]);
  const cards = useMemo(() => (shown ? statCards(shown, fresh ? previous : null) : []), [shown, fresh, previous]);
  const loadingRange = !fresh && !report.error;
  const reload = () => {
    report.reload();
    earlier.reload();
  };

  return (
    <div className="flex min-w-0 flex-col gap-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-title-1-semibold text-text-primary">Lead sources</h1>
          <p className="text-body-regular text-text-secondary">
            Leads, contacted, converted and paying clients per source: which ads and pages bring paying clients, and why leads were lost.
          </p>
          <p className="text-caption-1-medium text-text-secondary">{rangeLabel(params, range)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FilterPanelButton config={config} filters={f} page={LEAD_SOURCES_VIEWS_PAGE} />
          <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={reload} disabled={report.isLoading}>
            Refresh
          </Button>
        </div>
      </header>

      {report.error && shown ? (
        <p role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
          {report.error.message || 'Couldn’t load this period.'}
        </p>
      ) : null}

      <div className="flex min-w-0 items-start gap-4">
        <FilterPanel config={config} filters={f} page={LEAD_SOURCES_VIEWS_PAGE} />
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          {!shown && report.error ? (
            <div role="alert" className={cx(CARD, 'items-start')}>
              <p className="text-body-regular text-text-primary">{report.error.message || 'Couldn’t load the report.'}</p>
              <Button variant="secondary" size="small" onClick={report.reload}>
                Try again
              </Button>
            </div>
          ) : null}
          {!shown && !report.error ? <ReportSkeleton /> : null}

          {shown ? (
            <div className={cx('flex min-w-0 flex-col gap-4 transition-opacity', loadingRange && 'opacity-60')} aria-busy={loadingRange || undefined}>
              <section aria-label="Totals" className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3 xl:grid-cols-5">
                {cards.map((c) => (
                  <StatCard key={c.key} label={c.label} value={c.value} change={c.change ?? undefined} changeLabel={`vs ${formatRange(before)}`} />
                ))}
              </section>

              <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-3">
                <div className="min-w-0 xl:col-span-2">
                  <LeadSourcesChart data={chart} />
                </div>
                <LostReasons list={shown.lostReasons} />
              </div>

              <AdminTable
                aria-label="Leads by source"
                list={staticList({ rows, isLoading: report.isLoading, hasLoaded: report.hasLoaded, error: report.error, reload: report.reload })}
                columns={SOURCE_COLUMNS}
                rowLabel={(r) => r.label}
                keyboardShortcuts={false}
                exportUrl={exportUrlFor(range)}
                exportFileName="lead-sources.csv"
                noun="sources"
                emptyIcon={RiPieChartLine}
                emptyMessage="No leads in this period."
              />

              <BookingChannels list={shown.bookingChannels} />
              <LeadChannels list={shown.channels} />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
