'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { RiAddLine, RiCalendarCloseLine, RiFileAddLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Chip } from '@/components/board/base/badges/chip';
import { SearchField } from '@/components/board/base/search-field/search-field';
import { Select, SelectItem } from '@/components/board/base/select/select';
import { SegmentedControl, SegmentedControlItem } from '@/components/board/base/segmented-control/segmented-control';
import BoardRoot from '@/components/admin/BoardRoot';
import { ClientDrawerProvider, ClientLink } from '@/components/admin/clients/ClientLink';
import {
  AdminTable,
  FilterPanel,
  FilterPanelButton,
  readPage,
  textColumn,
  toQueryString,
  useDebouncedValue,
  useDrawerParam,
  useInfiniteList,
  UpdatedAgo,
  useUrlFilters,
} from '@/components/admin/kit';
import { adminApi, sessionsApi, refundsApi } from '@/lib/api/staff';
import { useAuth } from '@/contexts/AuthContext';
import { sessionBookedAtIso } from '@/lib/sessionBookedAt';
import BookingDialogs from './BookingDialogs';
import BookingDrawer from './BookingDrawer';
import BookingForms from './BookingForms';
import useBookingActions from './useBookingActions';
import useTherapistOptions from './useTherapistOptions';
import { SCHEMA, SORTS, STATUS_TABS, filterConfig, sortId, statusFilterLabel, toApiParams } from './bookingFilters';
import {
  clientEmail,
  clientName,
  clientPhone,
  extraChips,
  formatDate,
  formatPrice,
  formatStamp,
  formatTime,
  packageLabel,
  sessionTypeChip,
  statusChip,
  therapistName,
} from './bookingFormat';

const SAVED_VIEWS_PAGE = 'bookings';
const LIST_ENDPOINT = '/admin/sessions/all';
const PAGE_SIZE = 50;

/* -------------------------------------------------------------- fetching */

async function fetchSessions({ page, limit, params }) {
  const res = await sessionsApi.getAllSessions({ ...toApiParams(params), page, limit });
  if (res && res.success === false) throw new Error(res.message || 'Couldn’t load bookings.');
  return readPage(res, 'sessions');
}

// Each purchase is a line of its own: one without a plan by its session.
const packageRowId = (pkg) =>
  `pkg-${pkg.client_id}-${pkg.package_id || pkg.session_id || pkg.package_group_id || pkg.psychologist_id}`;

const canBookNextOf = (pkg) => pkg.package?.can_book_next === true && Boolean(pkg.package_id || pkg.session_id);

/** Packages with sessions left: one request, the whole list (not paged by the server). */
async function fetchPackages({ page }) {
  if (page > 1) return { rows: [], total: null };
  const res = await adminApi.getPackagesWithRemaining();
  if (res && res.success === false) throw new Error(res.message || 'Couldn’t load packages.');
  const rows = (res?.data?.packages ?? []).map((pkg) => ({ ...pkg, id: packageRowId(pkg) }));
  return { rows, total: rows.length };
}

function fetchPage(args) {
  return args.params?.view === 'packages' ? fetchPackages(args) : fetchSessions(args);
}

/* --------------------------------------------------------------- columns */

function ChipList({ chips }) {
  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {chips.map((chip) => (
        <Chip key={chip.label} variant="caption" color={chip.color} title={chip.title}>
          {chip.label}
        </Chip>
      ))}
    </span>
  );
}

function sessionColumns(now) {
  return [
    textColumn('scheduled_date', 'Session', {
      className: 'min-w-44',
      format: (_v, row) => (
        <span className="flex flex-col">
          <span className="whitespace-nowrap text-body-medium text-text-primary">
            {formatDate(row.scheduled_date)}, {formatTime(row.scheduled_time)}
          </span>
          <ChipList chips={[sessionTypeChip(row), ...extraChips(row)]} />
        </span>
      ),
    }),
    textColumn('client', 'Client', {
      id: 'client',
      className: 'min-w-48',
      format: (_v, row) => (
        <span className="flex min-w-0 flex-col">
          <span className="text-body-medium text-text-primary">
            <ClientLink clientId={row.client_id || row.client?.id}>{clientName(row) || '—'}</ClientLink>
          </span>
          <span className="truncate text-caption-1-regular text-text-secondary">{clientEmail(row) || '—'}</span>
          <span className="text-caption-1-regular text-text-secondary">{clientPhone(row) || '—'}</span>
        </span>
      ),
    }),
    textColumn('psychologist', 'Therapist', {
      id: 'therapist',
      className: 'min-w-36',
      format: (_v, row) => therapistName(row) || <span className="text-text-tertiary">—</span>,
    }),
    textColumn('status', 'Status', {
      className: 'w-40',
      format: (_v, row) => {
        const chip = statusChip(row, now);
        return (
          <Chip variant="caption" color={chip.color}>
            {chip.label}
          </Chip>
        );
      },
    }),
    {
      id: 'price',
      accessorFn: (row) => row.price,
      header: 'Price',
      cell: ({ getValue }) => <span className="tabular-nums">{formatPrice(getValue())}</span>,
      meta: { className: 'w-24', align: 'end' },
    },
    textColumn('created_at', 'Booked at', {
      className: 'w-36 whitespace-nowrap text-text-secondary',
      // A rescheduled or transferred booking shows when it was last changed, as before.
      format: (_v, row) =>
        (row.status === 'rescheduled' || row.original_psychologist_id) && row.updated_at
          ? formatStamp(row.updated_at)
          : formatStamp(sessionBookedAtIso(row)),
    }),
  ];
}

const nameOf = (person) => `${person?.first_name || ''} ${person?.last_name || ''}`.trim() || '—';

function packageColumns() {
  return [
    textColumn('client', 'Client', {
      id: 'client',
      className: 'min-w-40',
      format: (v, row) => <ClientLink clientId={row.client_id || v?.id}>{nameOf(v)}</ClientLink>,
    }),
    textColumn('psychologist', 'Therapist', { id: 'therapist', className: 'min-w-36', format: (v) => nameOf(v) }),
    textColumn('package', 'Plan', {
      id: 'plan',
      className: 'min-w-40',
      format: (pkg) => {
        const total = pkg?.total_sessions ?? pkg?.session_count ?? 0;
        return (
          <span className="flex flex-col">
            <span className="text-body-medium text-text-primary">{packageLabel(pkg)}</span>
            {total > 0 ? <span className="text-caption-1-regular text-text-secondary">{total} sessions in plan</span> : null}
          </span>
        );
      },
    }),
    textColumn('package', 'Progress', {
      id: 'progress',
      className: 'w-52 whitespace-nowrap',
      format: (pkg) =>
        `${pkg?.completed_sessions ?? 0}/${pkg?.total_sessions ?? pkg?.session_count ?? 0} completed · ${pkg?.remaining_sessions ?? 0} left`,
    }),
    textColumn('upcoming_sessions', 'Upcoming sessions', {
      id: 'upcoming',
      className: 'min-w-44',
      format: (list) =>
        list?.length ? (
          <ul className="flex flex-col gap-0.5">
            {list.map((s) => (
              <li key={s.id} className="whitespace-nowrap">
                {formatDate(s.scheduled_date)} at {formatTime(s.scheduled_time)}
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-text-tertiary">—</span>
        ),
    }),
    textColumn('package', 'Next', {
      id: 'next',
      className: 'w-44',
      format: (pkg, row) =>
        canBookNextOf(row) ? null : pkg?.source === 'grouped' && pkg.remaining_sessions > 0 ? (
          <span className="text-caption-1-regular text-text-secondary">Book from the client’s package</span>
        ) : (
          <span className="text-text-tertiary">—</span>
        ),
    }),
  ];
}

/* ------------------------------------------------------------------ page */

/**
 * BookingsPage: /admin/bookings (admin redesign S3.1). A filter panel with
 * saved views, an infinitely scrolling table and the booking drawer.
 * Filters live in the URL (see bookingFilters.js); `?booking=<id>` is the
 * open drawer. Links from the inbox and ⌘K: `?open=<id>` opens the drawer,
 * `?refund=<refund request id>` opens its session's drawer and asks Cancel +
 * refund, `?new=1` starts a new booking. Must sit inside <Suspense> (it reads the URL).
 */
export default function BookingsPage() {
  const { user } = useAuth();
  const [now] = useState(() => new Date());
  const f = useUrlFilters(SCHEMA);
  const drawer = useDrawerParam('booking');
  const therapists = useTherapistOptions();
  const isPackages = f.filters.view === 'packages';

  /* search: typed locally, debounced into the URL */
  const [typed, setTyped] = useState(f.filters.search);
  const debounced = useDebouncedValue(typed, 400);
  const { setFilters } = f;
  useEffect(() => {
    setFilters((prev) => (prev.search === debounced ? {} : { search: debounced }));
  }, [debounced, setFilters]);
  const [seenSearch, setSeenSearch] = useState(f.filters.search);
  if (f.filters.search !== seenSearch) {
    setSeenSearch(f.filters.search);
    if (f.filters.search !== debounced) setTyped(f.filters.search);
  }
  const searchBox = useRef(null);

  // The packages view takes no filters: keep its list key apart from them.
  const listParams = useMemo(() => (isPackages ? { view: 'packages' } : f.params), [isPackages, f.params]);
  const list = useInfiniteList({ params: listParams, pageSize: PAGE_SIZE, fetchPage });
  const { setRows, setTotal, reload } = list;

  /* optimistic changes, shown in the table and the drawer */
  const [patches, setPatches] = useState({});
  const onPatch = useCallback(
    (id, patch) => {
      setRows((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
      setPatches((p) => ({ ...p, [id]: { ...p[id], ...patch } }));
    },
    [setRows],
  );
  const onLoaded = useCallback((id) => {
    setPatches((p) => {
      if (!p[id]) return p;
      const next = { ...p };
      delete next[id];
      return next;
    });
  }, []);

  // Forms open as drawers over the booking drawer (FormDrawer keeps focus
  // in the top one), so the booking drawer stays open underneath.
  const actions = useBookingActions({
    role: user?.role, // Mark complete: admin/superadmin only, not Operations
    onPatch,
    onReload: reload,
    onRemoved: (id) => {
      setRows((rows) => rows.filter((r) => r.id !== id));
      setTotal((t) => (Number.isFinite(t) ? Math.max(0, t - 1) : t));
      if (drawer.id === id) drawer.close();
    },
    onOpen: (booking) => drawer.open(booking.id),
  });

  /* ?open=, ?refund=, ?new=1 → the drawer or a flow */
  const searchParams = useSearchParams();
  const [autoAction, setAutoAction] = useState(null);
  // ⌘K's "New booking for …" links ?new=1&client=<id>: that `client` is not
  // the client drawer's key here, so the drawer holds while ?new=1 is in the
  // URL (the effect below drops both).
  const holdClient = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('new') === '1';
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const { newBooking } = actions;
  const { open: openDrawer } = drawer;
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const qs = new URLSearchParams(window.location.search);
    const open = qs.get('open');
    const refund = qs.get('refund');
    const isNew = qs.get('new');
    if (!open && !refund && !isNew) return undefined;
    qs.delete('open');
    qs.delete('refund');
    qs.delete('new');
    if (isNew) qs.delete('client'); // see holdClient
    if (open) qs.set('booking', open);
    const search = qs.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`);
    if (open) openDrawer(open);
    if (isNew === '1') newBooking();
    if (!refund) return undefined;
    // The inbox links a refund REQUEST (refund_requests.id): find its session.
    // An id that isn't an open request is taken as a session id. Not dropped
    // on the re-run our own replaceState causes; only on unmount.
    refundsApi
      .list('open')
      .then((data) => (data?.requests ?? []).find((r) => String(r.id) === refund)?.session_id ?? refund)
      .catch(() => refund)
      .then((sessionId) => {
        if (!mounted.current) return;
        openDrawer(sessionId);
        setAutoAction('refund');
      });
    return undefined;
  }, [searchParams, openDrawer, newBooking]);

  /* table */
  const columns = useMemo(() => (isPackages ? packageColumns() : sessionColumns(now)), [isPackages, now]);
  const config = useMemo(() => filterConfig({ therapists, view: f.filters.view }), [therapists, f.filters.view]);
  const exportUrl = isPackages ? undefined : `${LIST_ENDPOINT}?${toQueryString(toApiParams(f.params))}`;

  const drawerRow = drawer.id ? (list.rows.find((r) => String(r.id) === String(drawer.id)) ?? null) : null;

  const search = (
    <div ref={searchBox}>
      <SearchField
        aria-label="Search bookings"
        placeholder="Client name, email or booking ID"
        size="small"
        value={typed}
        onChange={setTyped}
        isDisabled={isPackages}
        isLoading={list.isLoading && !!typed}
      />
    </div>
  );

  const toolbar = (
    <>
      <FilterPanelButton config={config} filters={f} page={SAVED_VIEWS_PAGE} />
      {isPackages ? null : (
        <Select
          aria-label="Sort"
          size="sm"
          className="w-56"
          selectedKey={sortId(f.filters)}
          onSelectionChange={(key) => {
            const s = SORTS.find((o) => o.id === key);
            if (s) f.setFilters({ sort: s.sort, order: s.order });
          }}
        >
          {SORTS.map((o) => (
            <SelectItem key={o.id} id={o.id}>
              {o.label}
            </SelectItem>
          ))}
        </Select>
      )}
      <UpdatedAgo list={list} className="ml-auto" />
    </>
  );

  return (
    <>
      <BoardRoot>
        {/* Client names (table and drawer) open the client drawer, ?client=<id>;
            a session clicked there opens here, in the booking drawer. */}
        <ClientDrawerProvider onOpenBooking={openDrawer} isPaused={holdClient}>
          <div className="flex flex-col gap-6 p-4 sm:p-6">
            <header className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h1 className="text-title-1-semibold text-text-primary">Bookings</h1>
                <p className="text-body-regular text-text-secondary">
                  {isPackages
                    ? 'Packages with sessions left: their upcoming sessions, and the next one to book.'
                    : `${statusFilterLabel(f.filters.status)} sessions. Click a row for details, history and actions.`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="small" leadingIcon={RiFileAddLine} onClick={actions.addRecord}>
                  Add record
                </Button>
                <Button size="small" leadingIcon={RiAddLine} onClick={actions.newBooking}>
                  New booking
                </Button>
              </div>
            </header>

            {isPackages ? null : (
              <div data-tour="bookings-status" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                <SegmentedControl
                  aria-label="Status"
                  selectedKeys={STATUS_TABS.some((t) => t.id === (f.filters.status || 'upcoming')) ? [f.filters.status || 'upcoming'] : []}
                  onSelectionChange={(keys) => {
                    const [next] = [...keys];
                    if (next != null) f.setFilter('status', next === 'upcoming' ? '' : String(next));
                  }}
                >
                  {STATUS_TABS.map((t) => (
                    <SegmentedControlItem key={t.id} id={t.id}>
                      {t.label}
                    </SegmentedControlItem>
                  ))}
                </SegmentedControl>
              </div>
            )}

            <div className="flex items-start gap-4">
              <FilterPanel config={config} filters={f} page={SAVED_VIEWS_PAGE} />
              <AdminTable
                aria-label={isPackages ? 'Packages with sessions left' : 'Bookings'}
                className="min-w-0 flex-1"
                list={list}
                columns={columns}
                rowLabel={(row) => (isPackages ? nameOf(row.client) : clientName(row) || 'Booking')}
                onRowClick={isPackages ? undefined : (row) => drawer.open(row.id)}
                primaryAction={
                  isPackages
                    ? (pkg) =>
                        canBookNextOf(pkg)
                          ? { label: 'Book next session', onAction: () => actions.bookNextOfPackage(pkg) }
                          : null
                    : actions.primaryFor
                }
                rowActions={isPackages ? undefined : actions.menuFor}
                onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
                exportUrl={exportUrl}
                exportFileName="bookings.csv"
                search={search}
                toolbar={toolbar}
                noun={isPackages ? 'packages' : 'bookings'}
                sort={isPackages ? undefined : { id: f.filters.sort || 'created_at', direction: f.filters.order || 'desc' }}
                emptyIcon={RiCalendarCloseLine}
                emptyMessage={isPackages ? 'No packages with sessions left.' : 'No bookings match these filters.'}
                emptyActionLabel={isPackages ? undefined : 'Clear filters'}
                onEmptyAction={
                  isPackages
                    ? undefined
                    : () => {
                        f.reset();
                        setTyped('');
                      }
                }
              />
            </div>
          </div>

          <BookingDrawer
            bookingId={drawer.id}
            isOpen={drawer.isOpen}
            onClose={drawer.close}
            actions={actions}
            listRow={drawerRow}
            patch={drawer.id ? patches[drawer.id] : null}
            onLoaded={onLoaded}
            autoAction={autoAction}
            onAutoActionDone={() => setAutoAction(null)}
          />
          <BookingDialogs actions={actions} />
          <BookingForms actions={actions} />
        </ClientDrawerProvider>
      </BoardRoot>
    </>
  );
}
