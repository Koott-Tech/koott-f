'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RiCalendarCheckLine, RiEyeLine, RiMailSendLine, RiRefreshLine } from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Button } from '@/components/board/base/buttons/button';
import { SearchField } from '@/components/board/base/search-field/search-field';
import { toast } from '@/components/board/base/toast/toast';
import BoardRoot from '@/components/admin/BoardRoot';
import { AdminTable, textColumn, useDebouncedValue, useUrlFilters } from '@/components/admin/kit';
import { peopleApi, tasksApi } from '@/lib/api/staff';
import { cx } from '@/lib/board/cx';
import { useDashBase } from '@/lib/dashBase';
import { STATES, askLabel, connectTaskBody, countsOf, filterTherapists, stateOf, therapistsOf } from './calendarFormat';

/** The URL filters: ?state=needs_reconnect,not_connected and ?q=. */
export const SCHEMA = {
  q: { type: 'text' },
  state: { type: 'multi', values: STATES.map((s) => s.value) },
};

// GET /api/people is the whole staff list: kept 30 s, so coming back to the
// page (or another tab of it) within that costs nothing. No polling.
const CACHE_MS = 30_000;
let cache = null; // { at, promise }

/** Forget the cached people list (tests; Refresh). */
export function clearCalendarCache() {
  cache = null;
}

function loadPeople(force) {
  if (!force && cache && Date.now() - cache.at < CACHE_MS) return cache.promise;
  const promise = peopleApi.list().then((d) => therapistsOf(d?.people));
  cache = { at: Date.now(), promise };
  promise.catch(() => {
    if (cache?.promise === promise) cache = null;
  });
  return promise;
}

/**
 * CalendarSyncPage: /admin/calendar (admin redesign S3.5) and /hr/calendar
 * (story 9.2, one page for both). Every active therapist's Google Calendar
 * connection, as a table with the state filter in the URL and a one-click
 * "Ask to connect / reconnect" task. "Open" goes to the therapist's drawer
 * on the Therapists page of the dashboard it is opened in (useDashBase:
 * /hr/therapists for HR, /admin/therapists for admins). Must sit inside
 * <Suspense> (it reads the URL); wraps itself in its own BoardRoot.
 */
export default function CalendarSyncPage() {
  return (
    <BoardRoot>
      <CalendarBody />
    </BoardRoot>
  );
}

function CalendarBody() {
  const router = useRouter();
  const base = useDashBase();
  const f = useUrlFilters(SCHEMA);
  const [state, setState] = useState({ rows: null, error: null, loading: true });
  const [tick, setTick] = useState({ n: 0, force: false });
  const [sent, setSent] = useState({}); // person key → true
  const [sending, setSending] = useState(null);

  useEffect(() => {
    let live = true;
    loadPeople(tick.force)
      .then((rows) => live && setState({ rows, error: null, loading: false }))
      .catch((error) => live && setState((s) => ({ ...s, error, loading: false })));
    return () => {
      live = false;
    };
  }, [tick]);
  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true }));
    setTick((t) => ({ n: t.n + 1, force: true }));
  }, []);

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

  const all = useMemo(() => state.rows || [], [state.rows]);
  const counts = useMemo(() => countsOf(all), [all]);
  const rows = useMemo(() => filterTherapists(all, f.params), [all, f.params]);
  const picked = f.filters.state;

  const ask = async (p) => {
    if (sending) return;
    setSending(p.key);
    try {
      await tasksApi.create(connectTaskBody(p));
      setSent((s) => ({ ...s, [p.key]: true }));
      toast.success(`Task sent to ${p.name}.`);
    } catch (err) {
      toast.error(err?.message || 'Couldn’t send the task.');
    } finally {
      setSending(null);
    }
  };

  const cols = useMemo(
    () => [
      textColumn('name', 'Therapist', {
        className: 'min-w-56',
        format: (_v, p) => (
          <span className="flex min-w-0 flex-col">
            <span className="text-body-medium text-text-primary">{p.name}</span>
            <span className="truncate text-caption-1-regular text-text-secondary">
              {p.jobTitle || 'Therapist'} · {p.email}
            </span>
          </span>
        ),
      }),
      textColumn('calendar', 'Google Calendar', {
        className: 'w-44',
        format: (v) => {
          const s = stateOf(v);
          return (
            <Chip variant="caption" color={s.color}>
              {s.label}
            </Chip>
          );
        },
      }),
    ],
    [],
  );

  const list = {
    rows,
    total: rows.length,
    isLoading: state.loading && !state.rows,
    isLoadingMore: false,
    error: state.rows ? null : state.error,
    hasMore: false,
    loadMore: () => {},
    reload,
    setRows: () => {},
  };

  return (
    <div className="flex flex-col gap-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-title-1-semibold text-text-primary">Calendar sync</h1>
          <p className="text-body-regular text-text-secondary">
            Every active therapist’s Google Calendar. They connect from Settings in their dashboard; a broken sync also creates the task
            automatically.
          </p>
        </div>
        <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={reload} disabled={state.loading}>
          Refresh
        </Button>
      </header>

      {state.error && state.rows ? (
        <p role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
          {state.error.message}
        </p>
      ) : null}

      <section aria-label="Therapists by calendar state" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {STATES.map((s) => {
          const on = picked.length === 1 && picked[0] === s.value;
          return (
            <button
              key={s.value}
              type="button"
              aria-pressed={on}
              onClick={() => f.setFilter('state', on ? [] : [s.value])}
              className={cx(
                'flex flex-col gap-1 rounded-xl border p-3 text-left transition-colors duration-150',
                'outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                on
                  ? 'border-border-button-active bg-background-tertiary-default'
                  : 'border-border-button-default bg-background-primary-default hover:bg-background-primary-hover',
              )}
            >
              <span className="text-caption-1-regular text-text-secondary">{s.label}</span>
              <span className="text-title-3-semibold tabular-nums text-text-primary">{state.rows ? counts[s.value] || 0 : '…'}</span>
            </button>
          );
        })}
      </section>

      <AdminTable
        aria-label="Calendar sync"
        list={list}
        columns={cols}
        getRowId={(p) => p.key}
        rowLabel={(p) => p.name}
        onRowClick={(p) => router.push(`${base}/therapists?therapist=${encodeURIComponent(p.id)}`)}
        primaryAction={(p) =>
          p.calendar === 'connected'
            ? null
            : sent[p.key]
              ? { label: 'Task sent', isDisabled: true }
              : { label: sending === p.key ? 'Sending…' : askLabel(p), isDisabled: Boolean(sending), onAction: () => ask(p) }
        }
        rowActions={(p) => [
          { id: 'open', label: 'Open therapist', icon: RiEyeLine, onAction: () => router.push(`${base}/therapists?therapist=${encodeURIComponent(p.id)}`) },
          p.calendar !== 'connected' && !sent[p.key]
            ? { id: 'ask', label: askLabel(p), icon: RiMailSendLine, onAction: () => ask(p) }
            : null,
        ].filter(Boolean)}
        onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
        search={
          <div ref={searchBox}>
            <SearchField aria-label="Search therapists" placeholder="Name, email or title" size="small" value={typed} onChange={setTyped} />
          </div>
        }
        toolbar={
          picked.length ? (
            <Button variant="ghost" size="small" onClick={() => f.setFilter('state', [])}>
              Show every state
            </Button>
          ) : null
        }
        noun="therapists"
        emptyIcon={RiCalendarCheckLine}
        emptyMessage={f.activeCount ? 'No therapists match.' : 'No active therapists.'}
        emptyActionLabel={f.activeCount ? 'Clear filters' : undefined}
        onEmptyAction={
          f.activeCount
            ? () => {
                f.reset();
                setTyped('');
              }
            : undefined
        }
      />
    </div>
  );
}
