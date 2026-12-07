'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { RiEyeLine, RiInboxLine, RiRefreshLine } from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Button } from '@/components/board/base/buttons/button';
import { SearchField } from '@/components/board/base/search-field/search-field';
import BoardRoot from '@/components/admin/BoardRoot';
import { ClientDrawerProvider, ClientLink } from '@/components/admin/clients';
import {
  AdminTable,
  FilterPanel,
  FilterPanelButton,
  textColumn,
  toQueryString,
  useDebouncedValue,
  useDrawerParam,
  useUrlFilters,
} from '@/components/admin/kit';
import { cx } from '@/lib/board/cx';
import AssessmentDrawer from './AssessmentDrawer';
import { PROGRESS, countsOf, filterGroups, findGroup, formatDate, formatTime, progressMeta } from './assessmentFormat';
import useAssessmentSessions, { LIMIT } from './useAssessmentSessions';

/** The drawer's URL key: ?assessment=<package key or session id>. ?open=<id> maps to it. */
export const ASSESSMENT_DRAWER_KEY = 'assessment';
const SAVED_VIEWS_PAGE = 'assessment-sessions';
const LIST_ENDPOINT = '/admin/sessions/all';

/** URL filters, both applied in the browser: ?progress= and ?q=. */
export const SCHEMA = {
  progress: { type: 'single', values: PROGRESS.map((p) => p.value) },
  q: { type: 'text' },
};
const FILTER_CONFIG = [
  { key: 'progress', label: 'Status', type: 'select', options: PROGRESS.map(({ value, label }) => ({ value, label })), placeholder: 'All assessments' },
];

const COUNT_TILES = [
  { value: '', label: 'Total assessments', key: 'total' },
  { value: 'completed', label: 'Completed', key: 'completed' },
  { value: 'in-progress', label: 'In progress', key: 'in-progress' },
  { value: 'pending', label: 'Pending', key: 'pending' },
];

/**
 * AssessmentSessionsPage: /admin/assessment-sessions (admin redesign S3.6).
 * Assessment packages (three sessions each, grouped by assessment, client
 * and payment as before) in a table with the progress filter and search in
 * the URL, saved views, count tiles, CSV of the sessions, and a read-only
 * drawer (`?assessment=<key>`; a session id works too, and `?open=<id>`
 * maps to it) with every field of the old details modal. PARITY.md maps
 * the old page. Must sit inside <Suspense> (it reads the URL); wraps itself
 * in its own BoardRoot.
 */
export default function AssessmentSessionsPage() {
  return (
    <BoardRoot>
      <ClientDrawerProvider>
        <AssessmentsBody />
      </ClientDrawerProvider>
    </BoardRoot>
  );
}

function AssessmentsBody() {
  const f = useUrlFilters(SCHEMA);
  const drawer = useDrawerParam(ASSESSMENT_DRAWER_KEY);
  const data = useAssessmentSessions();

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

  /* ?open=<id> → ?assessment=<id> */
  const searchParams = useSearchParams();
  const { open: openDrawer } = drawer;
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const qs = new URLSearchParams(window.location.search);
    const open = qs.get('open');
    if (!open) return;
    qs.delete('open');
    qs.set(ASSESSMENT_DRAWER_KEY, open);
    window.history.replaceState(null, '', `${window.location.pathname}?${qs.toString()}${window.location.hash}`);
    openDrawer(open);
  }, [searchParams, openDrawer]);

  const counts = useMemo(() => countsOf(data.groups), [data.groups]);
  const rows = useMemo(() => filterGroups(data.groups, f.filters), [data.groups, f.filters]);
  const found = useMemo(() => findGroup(data.groups, drawer.id), [data.groups, drawer.id]);

  const cols = useMemo(
    () => [
      textColumn('clientLabel', 'Client', {
        className: 'min-w-44',
        format: (v, g) => (
          <span className="flex min-w-0 flex-col">
            <span className="text-body-medium text-text-primary">
              <ClientLink clientId={g.client_id || g.client?.id}>{v}</ClientLink>
            </span>
            {g.client?.user?.email ? <span className="truncate text-caption-1-regular text-text-secondary">{g.client.user.email}</span> : null}
          </span>
        ),
      }),
      textColumn('title', 'Assessment', { className: 'min-w-40' }),
      textColumn('progress', 'Progress', {
        className: 'w-44',
        format: (p, g) => {
          const meta = progressMeta(p);
          return (
            <span className="flex flex-col items-start gap-1">
              <span className="tabular-nums">{`${g.completed}/${g.total} sessions completed`}</span>
              <Chip variant="caption" color={meta.color}>
                {meta.short}
              </Chip>
            </span>
          );
        },
      }),
      textColumn('next', 'Next session', {
        className: 'w-40',
        format: (s) =>
          s ? (
            <span className="flex flex-col whitespace-nowrap">
              <span>{`Session ${s.session_number || '?'} · ${formatDate(s.scheduled_date)}`}</span>
              {s.scheduled_time ? <span className="text-caption-1-regular text-text-secondary">{formatTime(s.scheduled_time)}</span> : null}
            </span>
          ) : (
            <span className="text-text-tertiary">—</span>
          ),
      }),
      textColumn('therapists', 'Psychologist', {
        className: 'min-w-36',
        format: (list) => (list.length ? list.join(', ') : <span className="italic text-text-tertiary">No psychologist assigned</span>),
      }),
      textColumn('sessions', 'Sessions', {
        className: 'w-24 text-text-secondary',
        format: (list) => `${list.length} session${list.length !== 1 ? 's' : ''}`,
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
    reload: data.reload,
    setRows: () => {},
  };

  // CSV: the sessions endpoint's export, one row per assessment session. The
  // server's search matches client name, email or therapist; the progress
  // filter has no server equivalent.
  const exportUrl = `${LIST_ENDPOINT}?${toQueryString({ session_type: 'assessment', search: f.filters.q.trim() || undefined })}`;
  const picked = f.filters.progress;
  const clearAll = () => {
    f.reset();
    setTyped('');
  };

  return (
    <>
      <div className="flex flex-col gap-6 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="text-title-1-semibold text-text-primary">Assessment sessions</h1>
            <p className="text-body-regular text-text-secondary">
              Each assessment is three sessions. Open one to see every session’s date, psychologist, summary and notes.
            </p>
          </div>
          <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={data.reload} disabled={data.isLoading}>
            Refresh
          </Button>
        </header>

        {data.error && data.hasLoaded ? (
          <p role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
            {data.error.message || 'Failed to load assessment sessions'}
          </p>
        ) : null}
        {data.hasLoaded && data.total > data.sessionsCount ? (
          <p className="rounded-xl bg-notification-information-background px-3 py-2 text-body-regular text-notification-information-foreground">
            Showing the newest {LIMIT.toLocaleString('en-IN')} of {data.total.toLocaleString('en-IN')} assessment sessions. The CSV export has them all.
          </p>
        ) : null}

        <section aria-label="Assessments by progress" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {COUNT_TILES.map((t) => {
            const on = t.value ? picked === t.value : !picked;
            return (
              <button
                key={t.key}
                type="button"
                aria-pressed={on}
                onClick={() => f.setFilter('progress', t.value && picked !== t.value ? t.value : '')}
                className={cx(
                  'flex flex-col gap-1 rounded-xl border p-3 text-left transition-colors duration-150',
                  'outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                  on
                    ? 'border-border-button-active bg-background-tertiary-default'
                    : 'border-border-button-default bg-background-primary-default hover:bg-background-primary-hover',
                )}
              >
                <span className="text-caption-1-regular text-text-secondary">{t.label}</span>
                <span className="text-title-3-semibold tabular-nums text-text-primary">{data.hasLoaded ? counts[t.key] : '…'}</span>
              </button>
            );
          })}
        </section>

        <div className="flex items-start gap-4">
          <FilterPanel config={FILTER_CONFIG} filters={f} page={SAVED_VIEWS_PAGE} />
          <AdminTable
            aria-label="Assessment sessions"
            className="min-w-0 flex-1"
            list={list}
            columns={cols}
            getRowId={(g) => g.key}
            rowLabel={(g) => `${g.clientLabel}, ${g.title}`}
            onRowClick={(g) => drawer.open(g.key)}
            rowActions={(g) => [{ id: 'open', label: 'View details', icon: RiEyeLine, onAction: () => drawer.open(g.key) }]}
            onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
            exportUrl={exportUrl}
            exportFileName="assessment-sessions.csv"
            search={
              <div ref={searchBox}>
                <SearchField aria-label="Search assessments" placeholder="Search by client name or email..." size="small" value={typed} onChange={setTyped} />
              </div>
            }
            toolbar={<FilterPanelButton config={FILTER_CONFIG} filters={f} page={SAVED_VIEWS_PAGE} />}
            noun="assessments"
            emptyIcon={RiInboxLine}
            emptyMessage={f.activeCount ? 'No assessments match these filters.' : 'No assessment sessions found'}
            emptyActionLabel={f.activeCount ? 'Clear filters' : undefined}
            onEmptyAction={f.activeCount ? clearAll : undefined}
          />
        </div>
      </div>

      <AssessmentDrawer
        assessmentId={drawer.id}
        isOpen={drawer.isOpen}
        onClose={drawer.close}
        group={found?.group ?? null}
        focusSessionId={found?.sessionId ?? null}
        isLoading={data.isLoading}
        error={data.hasLoaded ? null : data.error}
        onRetry={data.reload}
      />
    </>
  );
}
