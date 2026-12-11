'use client';

import { useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { RiRefreshLine, RiTrophyLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { SearchField } from '@/components/board/base/search-field/search-field';
import { KitPage } from '@/components/admin/kit/pageUi';
import { AdminTable, StatCard, staticList, textColumn, useCachedLoad, useUrlFilters, useUrlSearch } from '@/components/admin/kit';
import { staffFetch } from '@/lib/api/staff';
import {
  EVENT_RESULTS_CACHE,
  EVENT_RESULTS_ENDPOINT,
  EVENT_RESULTS_SCHEMA,
  dayRange,
  eventResultTotals,
  filterEventResults,
  pct,
  registrationsPath,
} from './eventResultsData';

const num = (key, header, { strong = false } = {}) => ({
  ...textColumn(key, header, {
    format: (v) => <span className={`tabular-nums ${strong ? 'text-body-medium text-text-primary' : ''}`}>{Number(v) || 0}</span>,
  }),
  meta: { className: 'w-28 whitespace-nowrap', align: 'end' },
});

const COLUMNS = [
  textColumn('title', 'Event', {
    className: 'min-w-64',
    format: (v, e) => (
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-body-medium text-text-primary">{v || e.slug}</span>
        <span className="truncate text-caption-1-regular text-text-secondary">{dayRange(e.first, e.last)}</span>
      </span>
    ),
  }),
  num('registrations', 'Registered'),
  num('attended', 'Attended'),
  num('converted', 'Became clients'),
  num('paying', 'Paying', { strong: true }),
  {
    ...textColumn('rate', 'Registered → paying', { format: (_v, e) => <span className="tabular-nums">{pct(e.paying, e.registrations)}</span> }),
    meta: { className: 'w-40 whitespace-nowrap', align: 'end' },
  },
];

const fetchEventResults = () => staffFetch(EVENT_RESULTS_ENDPOINT);

/**
 * EventResultsPage: /marketing/event-results (admin redesign S7.3; was
 * components/marketing/EventResults.jsx). One request
 * (GET /leads/event-results, kept 30 s), searched in the browser. Totals in
 * stat cards; each event's row opens its registrations. PARITY.md maps the
 * old page. Must sit inside <Suspense>; KitPage is its own BoardRoot.
 */
export default function EventResultsPage() {
  const router = useRouter();
  const f = useUrlFilters(EVENT_RESULTS_SCHEMA);
  const [typed, setTyped] = useUrlSearch(f, 'q');
  const searchBox = useRef(null);
  const data = useCachedLoad(...EVENT_RESULTS_CACHE, fetchEventResults);
  const all = data.data?.events;
  const rows = useMemo(() => filterEventResults(all, f.params), [all, f.params]);
  const t = useMemo(() => eventResultTotals(rows), [rows]);
  const shown = (n) => (data.hasLoaded ? n.toLocaleString('en-IN') : '—');
  const open = (e) => {
    const path = registrationsPath(e);
    if (path) router.push(path);
  };

  return (
    <KitPage
      title="Event results"
      description="Per event: who registered, who attended, and how many became clients and paid."
      actions={
        <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={data.reload} disabled={data.isLoading}>
          Refresh
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Registered" value={shown(t.registrations)} hint={data.hasLoaded ? `${t.events} ${t.events === 1 ? 'event' : 'events'}` : undefined} />
        <StatCard label="Attended" value={shown(t.attended)} hint={data.hasLoaded ? `${pct(t.attended, t.registrations)} of registered` : undefined} />
        <StatCard label="Became clients" value={shown(t.converted)} hint={data.hasLoaded ? `${pct(t.converted, t.registrations)} of registered` : undefined} />
        <StatCard label="Paying" value={shown(t.paying)} hint={data.hasLoaded ? `${pct(t.paying, t.registrations)} of registered` : undefined} />
      </div>

      {data.error && data.hasLoaded ? (
        <p role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
          {data.error.message || 'Couldn’t reload the event results.'}
        </p>
      ) : null}

      <AdminTable
        aria-label="Event results"
        className="min-w-0"
        list={staticList({ rows, isLoading: data.isLoading, hasLoaded: data.hasLoaded, error: data.error, reload: data.reload })}
        columns={COLUMNS}
        getRowId={(e) => e.slug}
        rowLabel={(e) => e.title || e.slug}
        onRowClick={(e) => open(e)}
        primaryAction={(e) => (registrationsPath(e) ? { label: 'Registrations', variant: 'secondary', onAction: () => open(e) } : null)}
        onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
        search={
          <div ref={searchBox}>
            <SearchField aria-label="Search events" placeholder="Event name" size="small" value={typed} onChange={setTyped} />
          </div>
        }
        noun="events"
        emptyIcon={RiTrophyLine}
        emptyMessage={typed ? 'No events match this search.' : 'No event registrations yet.'}
        emptyActionLabel={typed ? 'Clear search' : undefined}
        onEmptyAction={typed ? () => setTyped('') : undefined}
      />
    </KitPage>
  );
}
