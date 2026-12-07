'use client';

import { createContext, useContext, useMemo, useState } from 'react';
import { RiArrowDownSLine, RiArrowUpSLine } from '@remixicon/react';
import { AdminTable } from '@/components/admin/kit';
import { cx } from '@/lib/board/cx';
import { toCsv } from './reports';

const PAGE = 50;
const HIDE = { md: 'max-xl:hidden', lg: 'max-lg:hidden' };
const SUMMARY_ID = '__summary';
const noop = () => {};

// The sort lives in context, so the column defs (and the header buttons)
// stay the same objects while it changes: focus stays on the button.
const SortContext = createContext(null);

function SortHeader({ c }) {
  const { sort, setSort } = useContext(SortContext);
  return (
    <button
      type="button"
      title={c.info}
      onClick={() => setSort((s) => ({ k: c.k, dir: s.k === c.k ? -s.dir : -1 }))}
      className={cx(
        'inline-flex items-center gap-0.5 text-left font-[inherit] hover:text-text-primary focus-visible:underline',
        c.n && 'flex-row-reverse text-right',
      )}
    >
      {c.h}
      {sort.k === c.k ? (
        sort.dir < 0 ? (
          <RiArrowDownSLine className="size-4 shrink-0" aria-hidden />
        ) : (
          <RiArrowUpSLine className="size-4 shrink-0" aria-hidden />
        )
      ) : null}
    </button>
  );
}

/** A cell's text or node, as the report's column says. */
function cellOf(c, r) {
  if (c.render) return c.render(r);
  const v = r[c.k];
  if (c.fmt) return c.fmt(v, r);
  return v == null || v === '' ? '—' : String(v);
}

function sortRows(rows, c, dir) {
  if (!c) return rows;
  return [...rows].sort((a, b) => {
    const av = c.sortValue ? c.sortValue(a) : a[c.k];
    const bv = c.sortValue ? c.sortValue(b) : b[c.k];
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
    return String(av ?? '').localeCompare(String(bv ?? '')) * dir;
  });
}

/** Save a CSV string as a file. */
export function downloadCsv(text, filename) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * ReportTable: one report's rows in AdminTable (admin redesign S7.2).
 *   cols: [{ k, h, n, fmt, render, csv, sortValue, info, hide }] (reportViews.jsx)
 * - Click a header to sort by it (again to reverse); aria-sort follows.
 *   sortKey: the first order (default the first numeric column, newest or
 *   biggest first); false keeps the server's order.
 * - summary (optional): a "Summary" first row that stays on top.
 * - 50 rows, then 50 more as the table is scrolled to its end.
 * - csvName: Export CSV saves every row and column (also the hidden ones).
 * - onRowClick(row): the row opens something (Visitor Journeys' timeline).
 */
export default function ReportTable({ label, cols, rows, summary, sortKey, csvName, onRowClick, rowLabel, keyboardShortcuts = true, noun = 'rows' }) {
  const [sort, setSort] = useState({
    k: sortKey === false ? null : sortKey || cols.find((c) => c.n)?.k,
    dir: -1,
  });
  const [limit, setLimit] = useState(PAGE);
  const sortCol = cols.find((c) => c.k === sort.k);
  const sorted = useMemo(() => sortRows(rows || [], sortCol, sort.dir), [rows, sortCol, sort.dir]);

  const columns = useMemo(
    () =>
      cols.map((c, i) => ({
        id: c.k,
        accessorFn: (r) => r[c.k],
        header: () => <SortHeader c={c} />,
        cell: ({ row }) => {
          const r = row.original;
          if (r.id === SUMMARY_ID) {
            if (i === 0) return <b className="font-semibold">Summary</b>;
            const v = summary?.[c.k];
            return v == null ? '' : <b className="font-semibold tabular-nums">{c.fmt ? c.fmt(v, summary) : v}</b>;
          }
          return <span className={cx(c.n && 'whitespace-nowrap tabular-nums')}>{cellOf(c, r)}</span>;
        },
        meta: { align: c.n ? 'end' : undefined, className: HIDE[c.hide] },
      })),
    [cols, summary],
  );

  const shown = sorted.slice(0, limit).map((r, i) => (r && r.id != null ? r : { ...r, id: `r${i}` }));
  const list = {
    rows: summary ? [{ id: SUMMARY_ID }, ...shown] : shown,
    total: sorted.length,
    shownCount: shown.length,
    isLoading: false,
    isLoadingMore: false,
    error: null,
    hasMore: sorted.length > limit,
    loadMore: () => setLimit((l) => l + PAGE),
    reload: noop,
    setRows: noop,
  };

  const sortCtx = useMemo(() => ({ sort, setSort }), [sort]);
  return (
    <SortContext.Provider value={sortCtx}>
      <AdminTable
        aria-label={label}
        list={list}
        columns={columns}
        rowLabel={rowLabel}
        onRowClick={onRowClick ? (r) => r.id !== SUMMARY_ID && onRowClick(r) : undefined}
        onExport={csvName ? () => downloadCsv(toCsv(cols, sorted), csvName) : undefined}
        sort={sortCol ? { id: sortCol.k, direction: sort.dir < 0 ? 'desc' : 'asc' } : undefined}
        emptyMessage="No data yet for this period."
        keyboardShortcuts={keyboardShortcuts}
        noun={noun}
        maxHeight="min(640px, calc(100dvh - 12rem))"
      />
    </SortContext.Provider>
  );
}
