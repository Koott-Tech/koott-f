'use client';

import { useCallback, useEffect, useInsertionEffect, useMemo, useRef, useState } from 'react';
import { flexRender, tableFeatures, useTable } from '@tanstack/react-table';
import { RiDownload2Line, RiKeyboardLine, RiMore2Fill } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { IconButton } from '@/components/board/base/buttons/icon-button';
import {
  Dropdown,
  DropdownGroup,
  DropdownItem,
  DropdownPopover,
  DropdownTrigger,
} from '@/components/board/base/dropdown/dropdown';
import { Kbd } from '@/components/board/base/kbd/kbd';
import { Modal, ModalBody, ModalHeader } from '@/components/board/base/modal/modal';
import { toast } from '@/components/board/base/toast/toast';
import { adminApi } from '@/lib/backendApi';
import { cx } from '@/lib/board/cx';
import EmptyState from './EmptyState';
import SkeletonRows from './SkeletonRows';
import useTableShortcuts, { TABLE_SHORTCUTS } from './useTableShortcuts';
import useUndoable from './useUndoable';
import { optionLabel } from './columns';

const ROW_HEIGHT = 'h-14'; // D13: comfortable
// The list sorts, filters and pages (useInfiniteList); TanStack only lays out
// rows and cells, so the table registers no features (v9).
const TABLE_FEATURES = tableFeatures({});
const NO_ROW_CLICK = 'button, a, input, select, textarea, label, [role="button"], [data-no-row-click]';

/**
 * AdminTable: a list page's table (admin redesign S2.1). A plain semantic
 * <table> in BoardUI's table style, fed by useInfiniteList.
 *
 *   const list = useInfiniteList({ params: filters, fetchPage });
 *   const search = useRef(null);
 *   <AdminTable
 *     aria-label="Clients"
 *     list={list}
 *     columns={[
 *       textColumn('name', 'Name', { className: 'w-60' }),
 *       selectColumn({ key: 'status', header: 'Status', options: STATUSES, onChange: setStatus }),
 *     ]}
 *     rowLabel={(row) => row.name}
 *     onRowClick={(row) => openDrawer(row.id)}
 *     primaryAction={(row) => row.canMark ? { label: 'Mark complete', onAction: () => mark(row) } : null}
 *     rowActions={(row) => [{ id: 'cancel', label: 'Cancel', isDanger: true, onAction: () => cancel(row) }]}
 *     searchRef={search}
 *     search={<SearchField ref={search} … />}
 *     toolbar={<FilterPanelButton … />}
 *     exportUrl={`/admin/users?${query}`}
 *   />
 *
 * Props:
 * - list: the useInfiniteList result (rows, total, isLoading, isLoadingMore,
 *   error, hasMore, loadMore, reload, setRows). Optional `shownCount`: the
 *   number the footer calls shown, when rows holds one that isn't a record
 *   (a report's Summary row).
 * - columns: TanStack column defs (see textColumn, selectColumn).
 *   `meta.className` sizes a column; `meta.align: 'end'` right-aligns it.
 * - getRowId (default row.id), rowLabel(row) → a name for aria-labels.
 * - onRowClick(row): a click on the row (not on its controls), or Enter.
 * - primaryAction(row) → { label, onAction, isDisabled, variant } | null.
 * - rowActions(row) → [{ id, label, onAction, isDanger, icon }]; an empty
 *   list shows no ⋮.
 * - searchRef (a ref to the search input) or onSearchShortcut(), for `/`.
 * - exportUrl: the list's endpoint with its current filters (format=csv is
 *   added when missing), fetched with the auth header and saved as a file.
 *   Or onExport() to do it another way. exportFileName is the fallback name.
 * - search: the search field. It takes the whole first row of the toolbar
 *   on phones (the rest wraps below it) and is 288px wide from 640px.
 * - toolbar: nodes after the search (filters, sort, filter chips).
 * - emptyMessage, emptyActionLabel, onEmptyAction, emptyIcon: the EmptyState.
 * - noun: what the rows are, for the footer ("Showing 50 of 342 clients").
 * - maxHeight: the scroller's height (the header sticks inside it).
 * - keyboardShortcuts (default true): j/k, Enter, e, /, ? on the document.
 *   Use one AdminTable with shortcuts per page.
 * - sort: { id, direction: 'asc' | 'desc' }: the order the list is in (set by
 *   a sort control in the toolbar). The column with that id gets aria-sort,
 *   so a screen reader announces the order on its header.
 */
export default function AdminTable({
  list,
  columns,
  getRowId = defaultRowId,
  rowLabel,
  onRowClick,
  primaryAction,
  rowActions,
  searchRef,
  onSearchShortcut,
  exportUrl,
  onExport,
  exportFileName = 'export.csv',
  search,
  toolbar,
  emptyMessage = 'Nothing here yet.',
  emptyActionLabel,
  onEmptyAction,
  emptyIcon,
  noun,
  maxHeight = 'calc(100dvh - 16rem)',
  keyboardShortcuts = true,
  sort,
  className,
  'aria-label': ariaLabel,
}) {
  const { rows = [], total = null, isLoading, isLoadingMore, error, hasMore, loadMore, reload, setRows, shownCount } = list ?? {};
  const scrollRef = useRef(null);
  const bodyRef = useRef(null);
  const sentinelRef = useRef(null);
  const [active, setActive] = useState(-1);
  const [helpOpen, setHelpOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const activeIndex = active < rows.length ? active : -1;

  // Inline edits: one useUndoable for every select cell; the column's edit
  // config rides along as the first argument.
  const idRef = useRef(getRowId);
  useInsertionEffect(() => {
    idRef.current = getRowId;
  });
  const patchRow = useCallback(
    (row, makeRow) => {
      const id = idRef.current(row);
      setRows?.((rs) => rs.map((r) => (idRef.current(r) === id ? makeRow(r) : r)));
    },
    [setRows],
  );
  const runEdit = useUndoable(
    (edit, row, value, prev) => edit.onChange(row, value, prev),
    (result, edit, row, value, prev) =>
      edit.inverse ? edit.inverse(result, row, value, prev) : edit.onChange(row, prev, value),
    {
      message: (result, edit, row, value) =>
        edit.message ? edit.message(row, value, result) : `${edit.label}: ${optionLabel(edit, row, value)}`,
      apply: (edit, row, value) => patchRow(row, (r) => edit.setValue(r, value)),
      rollback: (edit, row, value, prev) => patchRow(row, (r) => edit.setValue(r, prev)),
    },
  );

  const hasPrimary = typeof primaryAction === 'function';
  const hasMenu = typeof rowActions === 'function';
  const allColumns = useMemo(() => {
    const cols = [...(columns ?? [])];
    if (hasPrimary) cols.push(PRIMARY_COLUMN);
    if (hasMenu) cols.push(MENU_COLUMN);
    return cols;
  }, [columns, hasPrimary, hasMenu]);

  const table = useTable({
    features: TABLE_FEATURES,
    data: rows,
    columns: allColumns,
    getRowId: (row, index) => String(getRowId(row) ?? index),
    meta: { runEdit, rowLabel, primaryAction, rowActions },
  });
  const tableRows = table.getRowModel().rows;
  const columnCount = allColumns.length || 1;

  // Infinite scroll: the sentinel under the last row asks for the next page
  // as it nears the bottom of the scroller. Not while a load failed: the
  // footer's Try again does that, so a broken page is not hammered.
  const canLoadMore = !!hasMore && !isLoading && !isLoadingMore && !error;
  const loadMoreRef = useRef(loadMore);
  useInsertionEffect(() => {
    loadMoreRef.current = loadMore;
  });
  useEffect(() => {
    if (!canLoadMore || typeof IntersectionObserver === 'undefined') return undefined;
    const sentinel = sentinelRef.current;
    if (!sentinel) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) loadMoreRef.current?.();
      },
      { root: scrollRef.current, rootMargin: '0px 0px 240px 0px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [canLoadMore, rows.length]);

  const rowElement = (index) => bodyRef.current?.querySelector(`tr[data-row-index="${index}"]`) ?? null;

  const moveTo = (index) => {
    if (!rows.length) return;
    const next = Math.max(0, Math.min(rows.length - 1, index));
    setActive(next);
    const el = rowElement(next);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView?.({ block: 'nearest' });
    if (next >= rows.length - 3 && canLoadMore) loadMore?.();
  };

  const openRow = (index) => {
    const row = rows[index];
    if (row && onRowClick) onRowClick(row);
  };

  useTableShortcuts(
    {
      next: () => (rows.length ? moveTo(activeIndex + 1) : false),
      prev: () => (rows.length ? moveTo(activeIndex < 0 ? 0 : activeIndex - 1) : false),
      open: () => {
        if (activeIndex < 0 || !onRowClick) return false;
        openRow(activeIndex);
        return undefined;
      },
      edit: () => {
        const index = activeIndex < 0 ? 0 : activeIndex;
        const target = rowElement(index)?.querySelector('[data-inline-edit] button:not([disabled])');
        if (!target) return false;
        setActive(index);
        target.focus();
        return undefined;
      },
      search: () => {
        if (searchRef?.current) {
          searchRef.current.focus();
          return undefined;
        }
        if (onSearchShortcut) {
          onSearchShortcut();
          return undefined;
        }
        return false;
      },
      help: () => setHelpOpen(true),
    },
    { enabled: keyboardShortcuts && !helpOpen },
  );

  const canExport = !!(exportUrl || onExport);
  const runExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      if (onExport) {
        await onExport();
      } else {
        const { blob, filename } = await adminApi.downloadCsv(withCsvFormat(exportUrl), exportFileName);
        saveBlob(blob, filename);
      }
    } catch (err) {
      toast.error('Couldn’t export this list.', { description: err?.message });
    } finally {
      setExporting(false);
    }
  };

  const showSkeleton = isLoading && rows.length === 0;
  const showEmpty = !isLoading && rows.length === 0;
  const headers = table.getHeaderGroups()[0]?.headers ?? [];
  const nounText = noun ? ` ${noun}` : '';

  return (
    <section
      className={cx('flex w-full flex-col overflow-hidden rounded-2xl border border-border-table bg-background-primary-default', className)}
    >
      <div className="flex flex-wrap items-center gap-2 px-3 py-2">
        {search ? <div className="w-full min-w-0 sm:w-72 sm:shrink-0">{search}</div> : null}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">{toolbar}</div>
        {canExport ? (
          <Button
            variant="secondary"
            size="small"
            leadingIcon={RiDownload2Line}
            onClick={runExport}
            disabled={exporting}
            aria-busy={exporting || undefined}
          >
            {exporting ? 'Exporting…' : 'Export CSV'}
          </Button>
        ) : null}
        {keyboardShortcuts ? (
          <IconButton
            icon={RiKeyboardLine}
            size="small"
            aria-label="Keyboard shortcuts"
            aria-haspopup="dialog"
            onClick={() => setHelpOpen(true)}
          />
        ) : null}
      </div>

      <div ref={scrollRef} className="relative overflow-auto" style={maxHeight ? { maxHeight } : undefined}>
        <table
          className="bui-table"
          aria-label={ariaLabel}
          aria-busy={isLoading || isLoadingMore || undefined}
          aria-rowcount={total != null ? total + 1 : undefined}
        >
          <thead>
            <tr>
              {headers.map((header) => {
                const meta = header.column.columnDef.meta ?? {};
                return (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={sortState(sort, header.column.id)}
                    className={cx('sticky top-0 z-10', meta.align === 'end' && 'text-end', meta.className)}
                  >
                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody ref={bodyRef}>
            {showSkeleton ? <SkeletonRows columns={columnCount} rows={8} rowClassName={ROW_HEIGHT} /> : null}
            {showEmpty ? (
              <tr>
                <td colSpan={columnCount}>
                  {error ? (
                    <EmptyState message="Couldn’t load this list." actionLabel="Try again" onAction={reload} />
                  ) : (
                    <EmptyState
                      message={emptyMessage}
                      actionLabel={emptyActionLabel}
                      onAction={onEmptyAction}
                      icon={emptyIcon}
                    />
                  )}
                </td>
              </tr>
            ) : null}
            {tableRows.map((row, index) => {
              const isActive = index === activeIndex;
              return (
                <tr
                  key={row.id}
                  data-row-index={index}
                  data-active={isActive || undefined}
                  aria-rowindex={index + 2}
                  aria-current={isActive || undefined}
                  tabIndex={isActive || (activeIndex < 0 && index === 0) ? 0 : -1}
                  onFocus={(e) => {
                    if (e.target === e.currentTarget || e.currentTarget.contains(e.target)) setActive(index);
                  }}
                  onClick={(e) => {
                    if (!e.currentTarget.contains(e.target)) return; // from a portal (menu, select)
                    const hit = e.target.closest(NO_ROW_CLICK);
                    if (hit && hit !== e.currentTarget && e.currentTarget.contains(hit)) return;
                    if (typeof window !== 'undefined' && window.getSelection?.()?.toString()) return;
                    setActive(index);
                    openRow(index);
                  }}
                  className={cx(
                    ROW_HEIGHT,
                    'scroll-mt-12 outline-none',
                    onRowClick && 'cursor-pointer',
                    'hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring',
                    isActive && 'bg-accent-50 shadow-[inset_3px_0_0_var(--color-accent-700)] hover:bg-accent-50',
                  )}
                >
                  {row.getAllCells().map((cell) => {
                    const meta = cell.column.columnDef.meta ?? {};
                    return (
                      <td key={cell.id} className={cx(meta.align === 'end' && 'text-end', meta.className)}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            {isLoadingMore ? <SkeletonRows columns={columnCount} rows={2} rowClassName={ROW_HEIGHT} /> : null}
          </tbody>
        </table>
        <div ref={sentinelRef} aria-hidden className="h-px w-full" />
      </div>

      <div className="flex min-h-11 items-center justify-between gap-3 border-t border-separator-border px-3 py-2 text-body-medium text-text-secondary">
        <p aria-live="polite">
          {isLoading && rows.length === 0
            ? 'Loading…'
            : total != null
              ? `Showing ${formatCount(shownCount ?? rows.length)} of ${formatCount(total)}${nounText}`
              : `Showing ${formatCount(shownCount ?? rows.length)}${nounText}`}
        </p>
        {error && rows.length > 0 ? (
          <span className="flex items-center gap-2">
            <span className="text-text-destructive">Couldn’t load more.</span>
            <Button variant="secondary" size="xs" onClick={hasMore ? loadMore : reload}>
              Try again
            </Button>
          </span>
        ) : null}
      </div>

      <ShortcutsDialog isOpen={helpOpen} onOpenChange={setHelpOpen} />
    </section>
  );
}

function PrimaryActionCell({ ctx }) {
  const action = ctx.table.options.meta?.primaryAction?.(ctx.row.original);
  if (!action) return null;
  return (
    <span data-no-row-click className="inline-flex">
      <Button
        variant={action.variant ?? 'secondary'}
        size="small"
        disabled={!!action.isDisabled}
        onClick={() => action.onAction?.(ctx.row.original)}
      >
        {action.label}
      </Button>
    </span>
  );
}

function RowMenuCell({ ctx }) {
  const meta = ctx.table.options.meta ?? {};
  const row = ctx.row.original;
  const items = meta.rowActions?.(row) ?? [];
  const [isOpen, setIsOpen] = useState(false);
  if (!items.length) return null;
  const name = meta.rowLabel?.(row);
  const label = name ? `More actions for ${name}` : 'More actions';
  return (
    <span data-no-row-click className="inline-flex">
      <Dropdown isOpen={isOpen} onOpenChange={setIsOpen}>
        <DropdownTrigger
          aria-label={label}
          className={cx(
            'relative inline-flex size-8 shrink-0 items-center justify-center rounded-2lg',
            'border border-border-button-default bg-background-primary-default text-foreground-icon-primary shadow-xs',
            'transition-[background-color,border-color] duration-150 ease',
            'hover:border-border-button-hover hover:bg-background-primary-hover',
            isOpen && 'border-border-button-active bg-background-primary-active',
          )}
        >
          <RiMore2Fill className="size-4 shrink-0" aria-hidden />
        </DropdownTrigger>
        <DropdownPopover aria-label={label} placement="bottom end" className="w-[220px] p-2">
          <DropdownGroup>
            {items.map(({ id, label: itemLabel, onAction, isDanger, icon: Icon }) => (
              <DropdownItem
                key={id ?? itemLabel}
                className="px-2 py-1.5"
                onSelect={() => {
                  setIsOpen(false);
                  onAction?.(row);
                }}
              >
                {Icon ? (
                  <Icon
                    className={cx('size-[18px] shrink-0', isDanger ? 'text-foreground-icon-error' : 'text-foreground-icon-secondary')}
                    aria-hidden
                  />
                ) : null}
                <span className={cx('truncate text-body-medium', isDanger ? 'text-text-destructive' : 'text-text-primary')}>
                  {itemLabel}
                </span>
              </DropdownItem>
            ))}
          </DropdownGroup>
        </DropdownPopover>
      </Dropdown>
    </span>
  );
}

const PRIMARY_COLUMN = {
  id: '__primary',
  header: () => <span className="sr-only">Action</span>,
  cell: (ctx) => <PrimaryActionCell ctx={ctx} />,
  meta: { className: 'w-px whitespace-nowrap', align: 'end' },
};

const MENU_COLUMN = {
  id: '__menu',
  header: () => <span className="sr-only">More actions</span>,
  cell: (ctx) => <RowMenuCell ctx={ctx} />,
  meta: { className: 'w-px', align: 'end' },
};

function ShortcutsDialog({ isOpen, onOpenChange }) {
  return (
    <Modal isOpen={isOpen} onOpenChange={onOpenChange} size="sm">
      <ModalHeader title="Keyboard shortcuts" />
      <ModalBody>
        <dl className="flex flex-col gap-2">
          {TABLE_SHORTCUTS.map(({ keys, label }) => (
            <div key={label} className="flex items-center justify-between gap-4">
              <dt className="text-body-regular text-text-secondary">{label}</dt>
              <dd className="flex gap-1">
                {keys.map((k) => (
                  <Kbd key={k}>{k}</Kbd>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </ModalBody>
    </Modal>
  );
}

/** aria-sort for a column: 'ascending' / 'descending' on the sorted one. */
export function sortState(sort, columnId) {
  if (!sort?.id || sort.id !== columnId) return undefined;
  const dir = String(sort.direction || '').toLowerCase();
  if (dir === 'asc' || dir === 'ascending') return 'ascending';
  if (dir === 'desc' || dir === 'descending') return 'descending';
  return undefined;
}

function defaultRowId(row) {
  return row?.id;
}

function formatCount(n) {
  return Number(n).toLocaleString('en-IN');
}

/** Adds format=csv to an endpoint unless it already has a format. */
export function withCsvFormat(url) {
  const [path, query = ''] = String(url).split('?');
  const params = new URLSearchParams(query);
  if (!params.has('format')) params.set('format', 'csv');
  return `${path}?${params.toString()}`;
}

function saveBlob(blob, filename) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
