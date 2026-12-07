'use client';

import { useMemo, useState } from 'react';
import { parseDate } from '@internationalized/date';
import { RiArrowDownSLine, RiArrowRightSLine, RiBarChartBoxLine, RiRefreshLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { DateRangePicker } from '@/components/board/base/date-picker/date-range-picker';
import { AdminTable, StatCard, textColumn, useUrlFilters } from '@/components/admin/kit';
import { istMonth } from '@/components/admin/therapists/therapistFormat';
import { cx } from '@/lib/board/cx';
import { Swatch } from './GroupForms';
import { inr, loadGroupsReport, niceDate, pct, reportRows, useLoader } from './groupsData';

const NUMBERS = [
  ['therapistCount', 'Therapists', (r) => (r.kind === 'group' || r.kind === 'total' ? (r.therapistCount ?? '—') : '')],
  ['sales', 'Sales', (r) => inr(r.sales)],
  ['payments', 'Payments', (r) => r.payments],
  ['sessions', 'Sessions', (r) => r.sessions],
  ['completed', 'Completed', (r) => r.completed],
  ['booked', 'Booked', (r) => r.booked],
  ['cancelled', 'Cancelled', (r) => r.cancelled],
  ['noShow', 'No-show', (r) => r.noShow],
  ['openSlots', 'Open slots', (r) => r.openSlots],
  ['utilisation', 'Utilisation', (r) => pct(r.utilisation)],
];

function columns() {
  return [
    {
      id: 'name',
      header: 'Group',
      cell: ({ row }) => {
        const r = row.original;
        if (r.kind === 'empty') return <span className="pl-8 text-caption-1-regular text-text-tertiary">No therapists in this group yet.</span>;
        if (r.kind === 'total') return <span className="text-body-semibold text-text-primary">Total</span>;
        if (r.kind === 'therapist') {
          return (
            <span className="flex flex-col pl-8">
              <span className="text-body-regular text-text-primary">{r.name}</span>
              <span className="text-caption-1-regular text-text-secondary">
                {r.designation}
                {r.active ? '' : ' · inactive'}
              </span>
            </span>
          );
        }
        const Chevron = r.expanded ? RiArrowDownSLine : RiArrowRightSLine;
        return (
          <span className="inline-flex items-center gap-2 text-body-medium text-text-primary">
            <Chevron className="size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
            <Swatch color={r.color} />
            <span className={cx(!r.id && 'italic text-text-secondary')}>{r.name}</span>
            <span className="sr-only">{r.expanded ? '(expanded)' : '(collapsed)'}</span>
          </span>
        );
      },
      meta: { className: 'min-w-56' },
    },
    ...NUMBERS.map(([key, header, format]) =>
      textColumn(key, header, {
        className: 'w-24 text-end tabular-nums whitespace-nowrap',
        format: (_v, r) => (r.kind === 'empty' ? '' : r.kind === 'total' ? <span className="text-body-semibold">{format(r)}</span> : format(r)),
      }),
    ),
  ];
}

const toRange = (from, to) => {
  try {
    return from && to ? { start: parseDate(from), end: parseDate(to) } : null;
  } catch {
    return null;
  }
};

/**
 * GroupsReport: sales, sessions and open slots per therapist group (the old
 * TherapistGroupsReport, in the kit). One group per therapist, so the
 * groups (plus "Ungrouped") add up to the Total row; the main totals
 * are also stat cards.
 *   Sales        successful payments in the range (by payment date)
 *   Sessions     scheduled in the range; completed / cancelled / no-show / still booked
 *   Open slots   bookable starts left from today to the end of the range
 *   Utilisation  booked ahead ÷ (booked ahead + open slots)
 * The range is in the URL (dateFrom / dateTo; this IST month by default).
 * A click on a group shows its therapists. No CSV: the report endpoint has
 * no ?format=csv. `stale` shows a note that groups changed since it loaded.
 * Must sit inside <Suspense> (it reads the URL).
 */
export default function GroupsReport({ stale = false, onRefreshed }) {
  const [schema] = useState(() => ({ date: { type: 'dateRange', default: istMonth() } }));
  const f = useUrlFilters(schema);
  const range = f.filters.date;
  const params = useMemo(() => ({ dateFrom: range.from, dateTo: range.to }), [range.from, range.to]);
  const key = JSON.stringify(params);
  const loaded = useLoader(loadReportByKey, key);
  const report = loaded.data;
  const [expanded, setExpanded] = useState({});
  const rows = useMemo(() => reportRows(report, expanded), [report, expanded]);
  const cols = useMemo(() => columns(), []);
  const totals = report?.totals;

  const list = {
    rows,
    total: null,
    isLoading: loaded.isLoading && !report,
    isLoadingMore: false,
    error: loaded.error,
    hasMore: false,
    loadMore: () => {},
    reload: loaded.reload,
    setRows: () => {},
  };

  const refresh = () => {
    loaded.reload();
    onRefreshed?.();
  };

  return (
    <section aria-labelledby="groups-report-title" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id="groups-report-title" className="text-title-3-semibold text-text-primary">
            Group performance
          </h2>
          <p className="text-body-regular text-text-secondary">
            {report?.dateFrom ? `${niceDate(report.dateFrom)} – ${niceDate(report.dateTo)}` : 'Sales, sessions and open slots per group.'}
            {report?.slotWindow ? ` · open slots from ${niceDate(report.slotWindow.from)}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangePicker
            aria-label="Report dates"
            className="w-64"
            value={toRange(range.from, range.to)}
            onChange={(r) => r && f.setFilter('date', { from: r.start.toString(), to: r.end.toString() })}
          />
          <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={refresh} disabled={loaded.isLoading}>
            Refresh
          </Button>
        </div>
      </div>

      {report && report.ready === false ? (
        <p className="rounded-xl bg-status-yellow-background px-3 py-2 text-body-regular text-status-yellow-text">{report.message}</p>
      ) : null}
      {stale ? (
        <p role="status" className="flex flex-wrap items-center gap-2 text-body-regular text-text-secondary">
          Groups changed since this report loaded.
          <Button variant="ghost" size="xs" onClick={refresh}>
            Refresh the report
          </Button>
        </p>
      ) : null}

      {totals ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Sales" value={inr(totals.sales)} />
          <StatCard label="Sessions" value={Number(totals.sessions || 0).toLocaleString('en-IN')} />
          <StatCard label="Open slots" value={Number(totals.openSlots || 0).toLocaleString('en-IN')} />
          <StatCard label="Utilisation" value={pct(totals.utilisation)} />
        </div>
      ) : null}

      <AdminTable
        aria-label="Group performance"
        list={list}
        columns={cols}
        getRowId={(r) => r.key}
        rowLabel={(r) => r.name}
        onRowClick={(r) => {
          if (r.kind === 'group') setExpanded((e) => ({ ...e, [r.key]: !e[r.key] }));
        }}
        keyboardShortcuts={false}
        maxHeight={null}
        noun="rows"
        emptyIcon={RiBarChartBoxLine}
        emptyMessage="No groups or therapists in this report."
      />
    </section>
  );
}

function loadReportByKey(key, opts) {
  return loadGroupsReport(JSON.parse(key), opts);
}
