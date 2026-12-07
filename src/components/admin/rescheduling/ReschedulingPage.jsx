'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { RiCalendarCheckLine, RiCalendarCloseLine, RiCalendarScheduleLine, RiExternalLinkLine, RiEyeLine, RiRefreshLine } from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Button } from '@/components/board/base/buttons/button';
import { AlertDialog } from '@/components/board/base/modal/modal';
import { SearchField } from '@/components/board/base/search-field/search-field';
import { toast } from '@/components/board/base/toast/toast';
import BoardRoot from '@/components/admin/BoardRoot';
import { ClientDrawerProvider, ClientLink, bookingHref } from '@/components/admin/clients';
import { AdminTable, FilterPanel, FilterPanelButton, textColumn, useDebouncedValue, useDrawerParam, useUrlFilters } from '@/components/admin/kit';
import { adminApi } from '@/lib/backendApi';
import { REQUEST_TYPES, STATUSES, STATUS_FILTERS, filterRows, formatDate, formatStamp, formatTime } from './rescheduleFormat';
import RescheduleDrawer, { DeclineForm } from './RescheduleDrawer';
import useRescheduleRequests, { clearRescheduleCache, findRequest } from './useRescheduleRequests';

/** The drawer's URL key: ?request=<notification id>. ?open=<id> (inbox) maps to it. */
export const REQUEST_DRAWER_KEY = 'request';
const SAVED_VIEWS_PAGE = 'rescheduling';

/** URL filters: ?status= goes to the server; ?type= and ?q= filter in the browser. */
export const SCHEMA = {
  status: { type: 'single', values: STATUS_FILTERS.map((s) => s.value) },
  type: { type: 'multi', values: REQUEST_TYPES.map((t) => t.value) },
  q: { type: 'text' },
};

const FILTER_CONFIG = [
  { key: 'status', label: 'Status', type: 'select', options: STATUS_FILTERS, placeholder: 'All requests' },
  { key: 'type', label: 'Request type', type: 'checkboxes', options: REQUEST_TYPES },
];

const same = (a, b) => String(a) === String(b);

function WhenCell({ date, time }) {
  if (!date) return <span className="text-text-tertiary">N/A</span>;
  return (
    <span className="flex flex-col whitespace-nowrap">
      <span>{formatDate(date)}</span>
      {time ? <span className="text-caption-1-regular text-text-secondary">{formatTime(time)}</span> : null}
    </span>
  );
}

/**
 * ReschedulingPage: /admin/rescheduling and /operations/rescheduling (admin
 * redesign S3.6). Clients' reschedule requests as a table with the status
 * filter (server), request type and search (browser) in the URL, saved
 * views, and a request drawer (`?request=<id>`; the inbox's `?open=<id>`
 * maps to it). Approve (with a confirm) and Decline (a form drawer with an
 * optional reason) call PUT /admin/reschedule-requests/:id as before.
 * PARITY.md maps the old page. Must sit inside <Suspense> (it reads the
 * URL); wraps itself in its own BoardRoot.
 */
export default function ReschedulingPage() {
  return (
    <BoardRoot>
      <ClientDrawerProvider>
        <ReschedulingBody />
      </ClientDrawerProvider>
    </BoardRoot>
  );
}

function ReschedulingBody() {
  const router = useRouter();
  const pathname = usePathname();
  const f = useUrlFilters(SCHEMA);
  const drawer = useDrawerParam(REQUEST_DRAWER_KEY);
  const data = useRescheduleRequests(f.filters.status);

  /* search: typed locally, debounced into the URL */
  const [typed, setTyped] = useState(f.filters.q);
  const debounced = useDebouncedValue(typed, 300);
  const { setFilters } = f;
  useEffect(() => {
    setFilters((prev) => (prev.q === debounced ? {} : { q: debounced }));
  }, [debounced, setFilters]);
  const [seenQ, setSeenQ] = useState(f.filters.q);
  if (f.filters.q !== seenQ) {
    setSeenQ(f.filters.q);
    if (f.filters.q !== debounced) setTyped(f.filters.q);
  }
  const searchBox = useRef(null);

  const rows = useMemo(() => filterRows(data.rows, f.filters), [data.rows, f.filters]);

  /* ?open=<id> (inbox) → ?request=<id> */
  const searchParams = useSearchParams();
  const { open: openDrawer } = drawer;
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const qs = new URLSearchParams(window.location.search);
    const open = qs.get('open');
    if (!open) return;
    qs.delete('open');
    qs.set(REQUEST_DRAWER_KEY, open);
    window.history.replaceState(null, '', `${window.location.pathname}?${qs.toString()}${window.location.hash}`);
    openDrawer(open);
  }, [searchParams, openDrawer]);

  /* the drawer's request: from the list, else looked up in the full list */
  const inList = drawer.id ? data.rows.find((r) => same(r.id, drawer.id)) : null;
  const needLookup = Boolean(drawer.id) && !inList && !data.isLoading;
  const [lookup, setLookup] = useState({ id: null, row: null, status: 'idle', error: null });
  const [lookupTick, setLookupTick] = useState(0);
  useEffect(() => {
    if (!needLookup) return undefined;
    let live = true;
    const id = drawer.id;
    findRequest(id)
      .then((row) => live && setLookup({ id, row, status: row ? 'done' : 'missing', error: null }))
      .catch((error) => live && setLookup({ id, row: null, status: 'error', error }));
    return () => {
      live = false;
    };
  }, [needLookup, drawer.id, lookupTick]);
  const drawerRequest = inList || (lookup.row && same(lookup.id, drawer.id) ? lookup.row : null);
  const drawerLoading = !drawerRequest && (data.isLoading || !same(lookup.id, drawer.id) || lookup.status === 'loading');
  const drawerError = !drawerRequest && same(lookup.id, drawer.id) && lookup.status === 'error' ? lookup.error : null;

  /* actions */
  const [approving, setApproving] = useState(null);
  const [declining, setDeclining] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const { reload } = data;
  const refresh = useCallback(() => {
    clearRescheduleCache();
    setLookup({ id: null, row: null, status: 'idle', error: null });
    reload();
  }, [reload]);

  const approve = async () => {
    const r = approving;
    if (!r) return;
    setBusyId(r.id);
    try {
      await adminApi.handleRescheduleRequest(r.id, 'approve', '');
      toast.success('Reschedule request approved successfully!');
      if (drawer.id && same(drawer.id, r.id)) drawer.close();
      refresh();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to approve reschedule');
      throw err;
    } finally {
      setBusyId(null);
    }
  };

  const decline = async (r, reason) => {
    setBusyId(r.id);
    try {
      return await adminApi.handleRescheduleRequest(r.id, 'reject', reason);
    } finally {
      setBusyId(null);
    }
  };

  const openBooking = (r) => router.push(bookingHref(r.sessionId, pathname));

  const cols = useMemo(
    () => [
      textColumn('clientLabel', 'Client', {
        className: 'min-w-44',
        format: (v, r) => (
          <span className="text-body-medium text-text-primary">
            <ClientLink clientId={r.clientId}>{v}</ClientLink>
          </span>
        ),
      }),
      textColumn('therapistLabel', 'Therapist', { className: 'min-w-36' }),
      textColumn('old', 'Old date', { id: 'old', className: 'w-40', format: (_v, r) => <WhenCell date={r.info.originalDate} time={r.info.originalTime} /> }),
      textColumn('new', 'New date', { id: 'new', className: 'w-40', format: (_v, r) => <WhenCell date={r.info.newDate} time={r.info.newTime} /> }),
      textColumn('requestType', 'Request type', { className: 'min-w-40', format: (t) => <span className="text-text-secondary">{t.label}</span> }),
      textColumn('state', 'Status', {
        className: 'w-28',
        format: (s) => (
          <Chip variant="caption" color={STATUSES[s].color}>
            {STATUSES[s].label}
          </Chip>
        ),
      }),
      textColumn('created_at', 'Requested', {
        className: 'w-40 whitespace-nowrap text-text-secondary',
        format: (v) => formatStamp(v),
      }),
    ],
    [],
  );

  const list = {
    rows,
    total: rows.length,
    isLoading: data.isLoading && !data.hasLoaded,
    isLoadingMore: false,
    error: data.hasLoaded ? null : data.error,
    hasMore: false,
    loadMore: () => {},
    reload: refresh,
    setRows: () => {},
  };

  const clearAll = () => {
    f.reset();
    setTyped('');
  };
  const pendingFilter = f.filters.status === 'pending';

  return (
    <>
      <div className="flex flex-col gap-6 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="text-title-1-semibold text-text-primary">Rescheduling requests</h1>
            <p className="text-body-regular text-text-secondary">
              Clients’ requests to move a session. Approve or decline the pending ones; open a row for the full request.
            </p>
          </div>
          <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={refresh} disabled={data.isLoading}>
            Refresh
          </Button>
        </header>

        {data.error && data.hasLoaded ? (
          <p role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
            {data.error.message || 'Failed to load reschedule requests'}
          </p>
        ) : null}

        <div className="flex items-start gap-4">
          <FilterPanel config={FILTER_CONFIG} filters={f} page={SAVED_VIEWS_PAGE} />
          <AdminTable
            aria-label="Reschedule requests"
            className="min-w-0 flex-1"
            list={list}
            columns={cols}
            rowLabel={(r) => r.clientLabel}
            onRowClick={(r) => drawer.open(r.id)}
            primaryAction={(r) =>
              r.state === 'pending'
                ? { label: busyId === r.id ? 'Processing…' : 'Approve', isDisabled: busyId === r.id, onAction: () => setApproving(r) }
                : null
            }
            rowActions={(r) =>
              [
                { id: 'open', label: 'View', icon: RiEyeLine, onAction: () => drawer.open(r.id) },
                r.state === 'pending' ? { id: 'approve', label: 'Approve', icon: RiCalendarCheckLine, onAction: () => setApproving(r) } : null,
                r.state === 'pending' ? { id: 'decline', label: 'Decline', icon: RiCalendarCloseLine, isDanger: true, onAction: () => setDeclining(r) } : null,
                r.sessionId ? { id: 'booking', label: 'Open the booking', icon: RiExternalLinkLine, onAction: () => openBooking(r) } : null,
              ].filter(Boolean)
            }
            onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
            search={
              <div ref={searchBox}>
                <SearchField aria-label="Search requests" placeholder="Client, phone, email or therapist" size="small" value={typed} onChange={setTyped} />
              </div>
            }
            toolbar={<FilterPanelButton config={FILTER_CONFIG} filters={f} page={SAVED_VIEWS_PAGE} />}
            noun="requests"
            emptyIcon={RiCalendarScheduleLine}
            emptyMessage={
              f.activeCount
                ? pendingFilter && !f.filters.q && !f.filters.type.length
                  ? 'There are no pending reschedule requests at this time.'
                  : 'No reschedule requests match these filters.'
                : 'There are no reschedule requests at this time.'
            }
            emptyActionLabel={f.activeCount ? 'Clear filters' : undefined}
            onEmptyAction={f.activeCount ? clearAll : undefined}
          />
        </div>
      </div>

      <RescheduleDrawer
        requestId={drawer.id}
        isOpen={drawer.isOpen}
        onClose={drawer.close}
        request={drawerRequest}
        isLoading={drawerLoading}
        error={drawerError}
        onRetry={() => {
          setLookup({ id: drawer.id, row: null, status: 'loading', error: null });
          setLookupTick((n) => n + 1);
        }}
        onApprove={setApproving}
        onDecline={setDeclining}
        busyId={busyId}
      />

      <AlertDialog
        isOpen={Boolean(approving)}
        onOpenChange={(open) => {
          if (!open) setApproving(null);
        }}
        variant="default"
        icon={RiCalendarCheckLine}
        title="Approve reschedule request"
        description={
          approving
            ? `Are you sure you want to approve this reschedule request? ${approving.clientLabel}: ${
                approving.info.newDate ? `${formatDate(approving.info.newDate)} ${approving.info.newTime ? formatTime(approving.info.newTime) : ''}`.trim() : 'new time not given'
              }.`
            : undefined
        }
        confirmLabel="Approve"
        pendingLabel="Processing…"
        onConfirm={approve}
      />

      <DeclineForm
        request={declining}
        isOpen={Boolean(declining)}
        onClose={() => setDeclining(null)}
        onSubmit={decline}
        onSaved={() => {
          const r = declining;
          toast.success('Reschedule request declined successfully!');
          if (r && drawer.id && same(drawer.id, r.id)) drawer.close();
          refresh();
        }}
      />
    </>
  );
}
