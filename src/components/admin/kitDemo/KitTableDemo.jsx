'use client';

// The Phase 2 demo (admin redesign): every shared list pattern on a
// 1,000-row fixture of fake bookings. Rendered at /admin/kit/table.
// Nothing here calls the admin API except saved views (page key
// `kit-table`, one cached GET): the list, edits, history and export all run
// in memory.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RiCalendarCloseLine,
  RiCheckLine,
  RiCloseCircleLine,
  RiEditLine,
  RiUserUnfollowLine,
} from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Input } from '@/components/board/base/input/input';
import { SearchField } from '@/components/board/base/search-field/search-field';
import { Select, SelectItem } from '@/components/board/base/select/select';
import { toast } from '@/components/board/base/toast/toast';
import {
  AdminTable,
  DetailDrawer,
  FieldErrorText,
  FilterPanel,
  FilterPanelButton,
  FormDrawer,
  HistorySection,
  StatCard,
  TypedConfirmModal,
  selectColumn,
  textColumn,
  useDebouncedValue,
  useDrawerParam,
  useInfiniteList,
  useUndoable,
  useUrlFilters,
} from '@/components/admin/kit';
import {
  FAIL_THERAPIST_ID,
  SESSION_TYPES,
  SORTS,
  STATUS_OPTIONS,
  THERAPISTS,
  bookingStats,
  bookingsToCsv,
  fakeDelay,
  fetchBookingsPage,
  filterBookings,
  fixtureHistory,
  generateBookings,
  isPast,
  needsMarking,
  sessionTypeLabel,
  statusLabel,
  therapistLabel,
} from './bookingFixture';

const SAVED_VIEWS_PAGE = 'kit-table';

const SCHEMA = {
  status: { type: 'multi', values: STATUS_OPTIONS.map((o) => o.id) },
  session_type: { type: 'single', values: SESSION_TYPES.map((o) => o.id) },
  therapist: { type: 'single', values: THERAPISTS.map((o) => o.id) },
  date: { type: 'dateRange' },
  search: { type: 'text' },
  sort: { type: 'single', default: 'date_desc', values: SORTS.map((o) => o.id), count: false },
};

const toValueOptions = (list) => list.map((o) => ({ value: o.id, label: o.label }));
const FILTERS = [
  { key: 'status', label: 'Status', type: 'checkboxes', options: toValueOptions(STATUS_OPTIONS) },
  { key: 'session_type', label: 'Session type', type: 'select', options: toValueOptions(SESSION_TYPES), placeholder: 'Any type' },
  { key: 'therapist', label: 'Therapist', type: 'select', options: toValueOptions(THERAPISTS), placeholder: 'Any therapist' },
  { key: 'date', label: 'Date', type: 'dateRange' },
];

const STATUS_CHIP = { booked: 'blue', completed: 'lime', no_show: 'yellow', cancelled: 'rose' };
const YOU = { name: 'You (demo)' };

const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

function formatDate(row) {
  const [y, m, d] = row.scheduled_date.split('-').map(Number);
  const day = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(y, m - 1, d));
  return `${day}, ${row.scheduled_time}`;
}

function statusChip(row, now) {
  if (needsMarking(row, now)) return { label: 'Needs marking', color: 'orange' };
  return { label: statusLabel(row.status), color: STATUS_CHIP[row.status] ?? 'neutral' };
}

function saveCsv(text, filename) {
  const href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export default function KitTableDemo() {
  const [now] = useState(() => new Date());
  // The fake database: the source of truth that fetchPage reads.
  const [db, setDb] = useState(() => generateBookings({ count: 1000, seed: 7, now }));
  // id → history entries recorded by this page's edits (newest first).
  const [changeLog, setChangeLog] = useState({});

  const f = useUrlFilters(SCHEMA);
  const drawer = useDrawerParam('booking');

  // Search: typed locally, debounced into the URL filters.
  const [typed, setTyped] = useState(f.filters.search);
  const debounced = useDebouncedValue(typed, 300);
  const { setFilters } = f;
  useEffect(() => {
    setFilters((prev) => (prev.search === debounced ? {} : { search: debounced }));
  }, [debounced, setFilters]);
  // The URL's search changed from outside (Clear all, a saved view, Back):
  // show it in the box.
  const [seenSearch, setSeenSearch] = useState(f.filters.search);
  if (f.filters.search !== seenSearch) {
    setSeenSearch(f.filters.search);
    if (f.filters.search !== debounced) setTyped(f.filters.search);
  }
  const searchBox = useRef(null);

  const list = useInfiniteList({
    params: f.params,
    pageSize: 50,
    fetchPage: (args) => fetchBookingsPage(db, args),
  });
  const { setRows } = list;

  const stats = useMemo(() => bookingStats(db, now), [db, now]);

  /* ------------------------------------------------------ fake backend */

  const patchDb = useCallback((id, patch) => {
    setDb((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }, []);
  const patchList = useCallback(
    (id, patch) => setRows((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r))),
    [setRows],
  );
  const logChange = useCallback((id, field, from, to, { revert = false } = {}) => {
    const entry = {
      id: `${id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      verb: 'changed',
      at: new Date().toISOString(),
      actor: YOU,
      details: { field, from, to, ...(revert ? { via: 'revert' } : {}) },
      ...(field === 'psychologist_id' ? { labels: { from: therapistLabel(from), to: therapistLabel(to) } } : {}),
    };
    setChangeLog((log) => ({ ...log, [id]: [entry, ...(log[id] ?? [])] }));
  }, []);

  /** A fake PATCH of one field: waits, fails for the "Always fails" therapist, then saves and logs. */
  const saveField = useCallback(
    async (id, field, from, to, opts) => {
      await fakeDelay(400);
      if (field === 'psychologist_id' && to === FAIL_THERAPIST_ID) {
        throw new Error('The demo server refused this therapist on purpose.');
      }
      patchDb(id, { [field]: to });
      logChange(id, field, from, to, opts);
    },
    [patchDb, logChange],
  );

  /* ------------------------------------------------------------ actions */

  // Mark complete and No-show: shown at once, Undo for 15 s.
  const setStatus = useUndoable(
    (row, to) => saveField(row.id, 'status', row.status, to),
    (_result, row, to) => saveField(row.id, 'status', to, row.status, { revert: true }),
    {
      message: (_result, row, to) => `${row.client}: ${statusLabel(to)}`,
      apply: (row, to) => patchList(row.id, { status: to }),
      rollback: (row) => patchList(row.id, { status: row.status }),
    },
  );

  // The row stays set while the dialog animates out; isOpen drives it.
  const [cancelling, setCancelling] = useState(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const askCancel = (row) => {
    setCancelling(row);
    setCancelOpen(true);
  };
  const confirmCancel = async () => {
    const row = cancelling;
    await fakeDelay(600);
    patchDb(row.id, { status: 'cancelled', refunded: true });
    patchList(row.id, { status: 'cancelled', refunded: true });
    logChange(row.id, 'status', row.status, 'cancelled');
    toast.success(`Cancelled, and ${rupees(row.price)} refunded to ${row.client}.`, { description: 'Demo only: no money moved.' });
  };

  const [editing, setEditing] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const askEdit = (row) => {
    setEditing(row);
    setEditOpen(true);
  };
  const editValues = useMemo(
    () =>
      editing
        ? {
            session_type: editing.session_type,
            scheduled_date: editing.scheduled_date,
            scheduled_time: editing.scheduled_time,
            price: String(editing.price),
          }
        : {},
    [editing],
  );
  const submitEdit = async (values) => {
    await fakeDelay(500);
    const price = Number(values.price);
    if (price > 10000) {
      // A server-side field error, shown next to its field.
      throw Object.assign(new Error('Check the price.'), { errors: { price: 'Over ₹10,000 needs a finance admin (demo rule).' } });
    }
    return { ...values, price };
  };
  const savedEdit = (values) => {
    const row = editing;
    const changed = Object.entries(values).filter(([k, v]) => String(row[k]) !== String(v));
    const patch = Object.fromEntries(changed);
    patchDb(row.id, patch);
    patchList(row.id, patch);
    changed.forEach(([field, to]) => logChange(row.id, field, row[field], to));
    toast.success(changed.length ? `Saved ${row.client}’s booking.` : 'Nothing changed.');
  };

  const actionsFor = (row) => {
    const items = [{ id: 'edit', label: 'Edit', icon: RiEditLine, onAction: () => askEdit(row) }];
    if (row.status === 'booked') {
      items.push({ id: 'no-show', label: 'Mark no-show', icon: RiUserUnfollowLine, onAction: () => setStatus(row, 'no_show') });
    }
    if (row.status !== 'cancelled') {
      items.push({ id: 'cancel', label: 'Cancel + refund', icon: RiCloseCircleLine, isDanger: true, onAction: () => askCancel(row) });
    }
    return items;
  };

  const primaryFor = (row) =>
    needsMarking(row, now) ? { label: 'Mark complete', onAction: () => setStatus(row, 'completed') } : null;

  /* ------------------------------------------------------------ columns */

  const columns = useMemo(
    () => [
      textColumn('id', 'Booking', { className: 'w-28 whitespace-nowrap text-text-secondary' }),
      textColumn('client', 'Client', {
        className: 'min-w-40',
        format: (value) => <span className="text-body-medium text-text-primary">{value}</span>,
      }),
      textColumn('scheduled_date', 'When', {
        className: 'w-44 whitespace-nowrap',
        format: (_value, row) => (
          <span className="flex flex-col">
            <span>{formatDate(row)}</span>
            {needsMarking(row, now) ? <span className="text-caption-1-regular text-status-orange-text">Needs marking</span> : null}
          </span>
        ),
      }),
      textColumn('session_type', 'Type', { className: 'w-28', format: (v) => sessionTypeLabel(v) }),
      selectColumn({
        key: 'status',
        header: 'Status',
        options: STATUS_OPTIONS,
        className: 'w-40',
        onChange: (row, value, prev) => saveField(row.id, 'status', prev, value),
        inverse: (_result, row, value, prev) => saveField(row.id, 'status', value, prev, { revert: true }),
        message: (row, value) => `${row.client}: ${statusLabel(value)}`,
      }),
      selectColumn({
        key: 'psychologist_id',
        header: 'Therapist',
        options: THERAPISTS,
        className: 'w-52',
        isDisabled: (row) => row.status === 'cancelled',
        onChange: (row, value, prev) => saveField(row.id, 'psychologist_id', prev, value),
        inverse: (_result, row, value, prev) => saveField(row.id, 'psychologist_id', value, prev, { revert: true }),
        message: (row, value) => `${row.client} → ${therapistLabel(value)}`,
      }),
      {
        id: 'price',
        accessorFn: (row) => row.price,
        header: 'Price',
        cell: ({ getValue }) => <span className="tabular-nums">{rupees(getValue())}</span>,
        meta: { className: 'w-24', align: 'end' },
      },
    ],
    [now, saveField],
  );

  /* ------------------------------------------------------------- drawer */

  const drawerRow = drawer.id
    ? (list.rows.find((r) => r.id === drawer.id) ?? db.find((r) => r.id === drawer.id) ?? null)
    : null;
  const historyEntries = useMemo(
    () => (drawerRow ? [...(changeLog[drawerRow.id] ?? []), ...fixtureHistory(drawerRow, now)] : []),
    [drawerRow, changeLog, now],
  );

  const exportCsv = async () => {
    await fakeDelay(300);
    const rows = filterBookings(db, f.params);
    saveCsv(bookingsToCsv(rows), `bookings-demo-${rows.length}.csv`);
    toast.success(`Exported ${rows.length.toLocaleString('en-IN')} bookings.`);
  };

  const search = (
    <div ref={searchBox}>
      <SearchField
        aria-label="Search bookings"
        placeholder="Search client, therapist or ID"
        size="small"
        value={typed}
        onChange={setTyped}
        isLoading={list.isLoading && !!typed}
      />
    </div>
  );

  const toolbar = (
    <>
      <FilterPanelButton config={FILTERS} filters={f} page={SAVED_VIEWS_PAGE} />
      <Select
        aria-label="Sort"
        size="sm"
        className="w-48"
        selectedKey={f.filters.sort}
        onSelectionChange={(key) => key && f.setFilter('sort', String(key))}
      >
        {SORTS.map((o) => (
          <SelectItem key={o.id} id={o.id}>
            {o.label}
          </SelectItem>
        ))}
      </Select>
    </>
  );

  return (
    <div className="flex flex-col gap-6 p-4 sm:p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-title-1-semibold text-text-primary">Table demo</h1>
        <p className="text-body-regular text-text-secondary">
          1,000 made-up bookings, served from memory with a short delay. Edits, history and export stay in this tab;
          saved views use the real backend.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatCard label="Upcoming" value={stats.upcoming.toLocaleString('en-IN')} />
        <StatCard label="Needs marking" value={stats.needsMarking.toLocaleString('en-IN')} />
        <StatCard
          label="Completed, 30 days"
          value={stats.completed.value.toLocaleString('en-IN')}
          change={stats.completed.change}
          series={stats.completed.series}
          changeLabel="vs previous 30 days"
        />
        <StatCard
          label="No-shows, 30 days"
          value={stats.noShows.value.toLocaleString('en-IN')}
          change={stats.noShows.change}
          series={stats.noShows.series}
          changeLabel="vs previous 30 days"
          invert
        />
        <StatCard
          label="Revenue, 30 days"
          value={rupees(stats.revenue.value)}
          change={stats.revenue.change}
          series={stats.revenue.series}
          changeLabel="vs previous 30 days"
        />
      </div>

      <div className="flex items-start gap-4">
        <FilterPanel config={FILTERS} filters={f} page={SAVED_VIEWS_PAGE} />
        <AdminTable
          aria-label="Bookings (demo)"
          className="min-w-0 flex-1"
          list={list}
          columns={columns}
          rowLabel={(row) => row.client}
          onRowClick={(row) => drawer.open(row.id)}
          primaryAction={primaryFor}
          rowActions={actionsFor}
          onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
          onExport={exportCsv}
          search={search}
          toolbar={toolbar}
          noun="bookings"
          emptyIcon={RiCalendarCloseLine}
          emptyMessage="No bookings match these filters."
          emptyActionLabel="Clear filters"
          onEmptyAction={() => {
            f.reset();
            setTyped('');
          }}
        />
      </div>

      <DetailDrawer
        isOpen={drawer.isOpen}
        onClose={drawer.close}
        aria-label="Booking"
        title={drawerRow?.client}
        subtitle={drawerRow ? `${sessionTypeLabel(drawerRow.session_type)} · ${formatDate(drawerRow)}` : undefined}
        chips={drawerRow ? [statusChip(drawerRow, now), { label: drawerRow.id, color: 'soft' }] : undefined}
        error={drawer.isOpen && !drawerRow ? `There is no booking ${drawer.id} in the demo data.` : null}
        primaryAction={
          drawerRow && needsMarking(drawerRow, now)
            ? { label: 'Mark complete', icon: RiCheckLine, onPress: () => setStatus(drawerRow, 'completed') }
            : undefined
        }
        secondaryActions={drawerRow ? [{ id: 'edit', label: 'Edit', icon: RiEditLine, onPress: () => askEdit(drawerRow) }] : []}
        menuActions={
          drawerRow
            ? actionsFor(drawerRow)
                .filter((a) => a.id !== 'edit')
                .map((a) => ({ ...a, onPress: a.onAction }))
            : []
        }
        sections={
          drawerRow
            ? [
                {
                  id: 'details',
                  title: 'Details',
                  content: (
                    <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-2">
                      <dt className="text-text-secondary">Client</dt>
                      <dd>{drawerRow.client}</dd>
                      <dt className="text-text-secondary">Therapist</dt>
                      <dd>{therapistLabel(drawerRow.psychologist_id)}</dd>
                      <dt className="text-text-secondary">Session type</dt>
                      <dd>{sessionTypeLabel(drawerRow.session_type)}</dd>
                      <dt className="text-text-secondary">When</dt>
                      <dd>
                        {formatDate(drawerRow)}
                        {isPast(drawerRow, now) ? ' (past)' : ''}
                      </dd>
                      <dt className="text-text-secondary">Price</dt>
                      <dd className="tabular-nums">
                        {rupees(drawerRow.price)}
                        {drawerRow.refunded ? ' (refunded)' : ''}
                      </dd>
                      <dt className="text-text-secondary">Status</dt>
                      <dd>
                        <Chip variant="caption" color={statusChip(drawerRow, now).color}>
                          {statusChip(drawerRow, now).label}
                        </Chip>
                      </dd>
                    </dl>
                  ),
                },
                { id: 'history', title: 'History', content: <HistorySection entries={historyEntries} /> },
              ]
            : undefined
        }
      />

      <FormDrawer
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        title={editing ? `Edit ${editing.client}’s booking` : 'Edit booking'}
        description={editing ? `${editing.id} · demo data` : undefined}
        initialValues={editValues}
        validate={(v) => ({
          scheduled_date: /^\d{4}-\d{2}-\d{2}$/.test(v.scheduled_date) ? null : 'Use YYYY-MM-DD.',
          scheduled_time: /^([01]\d|2[0-3]):[0-5]\d$/.test(v.scheduled_time) ? null : 'Use HH:MM, 24-hour.',
          price: Number(v.price) > 0 ? null : 'Enter a price above zero.',
        })}
        onSubmit={submitEdit}
        onSaved={savedEdit}
      >
        {(form) => (
          <>
            <div>
              <Select label="Session type" className="w-full" {...form.select('session_type')}>
                {SESSION_TYPES.map((o) => (
                  <SelectItem key={o.id} id={o.id}>
                    {o.label}
                  </SelectItem>
                ))}
              </Select>
              <FieldErrorText name="session_type" />
            </div>
            <Input label="Date" placeholder="YYYY-MM-DD" {...form.field('scheduled_date')} />
            <Input label="Time" placeholder="HH:MM" {...form.field('scheduled_time')} />
            <Input label="Price (₹)" inputMode="numeric" hint="Try more than 10,000 to see a server error." {...form.field('price')} />
          </>
        )}
      </FormDrawer>

      <TypedConfirmModal
        isOpen={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Cancel and refund?"
        description={
          cancelling
            ? `${cancelling.client}’s ${sessionTypeLabel(cancelling.session_type).toLowerCase()} session on ${formatDate(cancelling)} is cancelled and ${rupees(cancelling.price)} is refunded. This can’t be undone.`
            : undefined
        }
        expectedText={cancelling?.client ?? ''}
        inputLabel={cancelling ? `Type “${cancelling.client}” to confirm` : undefined}
        confirmLabel="Cancel + refund"
        pendingLabel="Refunding…"
        onConfirm={confirmCancel}
      />
    </div>
  );
}
