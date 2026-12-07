'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { RiFileListLine, RiFilter3Line, RiRefreshLine } from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Button } from '@/components/board/base/buttons/button';
import { Input } from '@/components/board/base/input/input';
import { SearchField } from '@/components/board/base/search-field/search-field';
import BoardRoot from '@/components/admin/BoardRoot';
import {
  AdminTable,
  DetailDrawer,
  FilterPanel,
  FilterPanelButton,
  formatWhen,
  textColumn,
  useCachedLoad,
  useDrawerParam,
  useInfiniteList,
  useOpenParam,
  useUrlFilters,
  useUrlSearch,
} from '@/components/admin/kit';
import { ClientDrawerProvider, ClientLink } from '@/components/admin/clients';
import { DateField } from '@/components/admin/bookings/forms/fields';
import {
  ACCESS_LOG_FILTER_CONFIG,
  ACCESS_LOG_SCHEMA,
  ACCESS_LOG_VIEWS_PAGE,
  ENTRY_DRAWER_KEY,
  PAGE_SIZE,
  RECENT_CACHE,
  describeEntry,
  exportUrlFor,
  fetchEntriesPage,
  fetchRecentEntries,
  findEntry,
  otherDetails,
  recordTarget,
  resourceLabel,
  verbOf,
  whoOf,
} from './accessLogData';

const muted = (text) => <span className="text-text-tertiary">{text}</span>;
const linkCls = 'rounded-sm text-text-primary underline-offset-2 hover:underline focus-visible:underline';

/** The record's label, opening its drawer where one exists. */
function RecordLink({ entry }) {
  const label = entry.record || '—';
  const target = recordTarget(entry);
  if (target?.kind === 'client') {
    return (
      <ClientLink clientId={target.id} className="text-text-primary">
        {label}
      </ClientLink>
    );
  }
  if (target?.kind === 'href') {
    return (
      <Link href={target.href} className={linkCls} aria-label={`Open ${resourceLabel(entry.resource).toLowerCase()} ${label}`}>
        {label}
      </Link>
    );
  }
  return <span>{label}</span>;
}

const COLUMNS = [
  textColumn('timestamp', 'When', { className: 'w-32 whitespace-nowrap', format: (v, e) => formatWhen(e.at || v) || muted('—') }),
  textColumn('user_email', 'Who', {
    className: 'min-w-48',
    format: (_v, e) => {
      const who = whoOf(e);
      return (
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-body-medium text-text-primary">{who.name}</span>
          <span className="truncate text-caption-1-regular text-text-secondary">
            {[who.name !== who.email ? who.email : '', who.role].filter(Boolean).join(' · ')}
          </span>
        </span>
      );
    },
  }),
  textColumn('verb', 'Action', {
    className: 'min-w-48',
    format: (v, e) => {
      const d = describeEntry(e);
      return (
        <span className="flex min-w-0 flex-col items-start gap-0.5">
          <Chip variant="caption" color={verbOf(v).color}>
            {verbOf(v).label}
          </Chip>
          {d.kind === 'change' ? <span className="line-clamp-2 break-words text-caption-1-regular text-text-secondary">{d.summary}</span> : null}
        </span>
      );
    },
  }),
  textColumn('record', 'Record', {
    className: 'min-w-48',
    format: (_v, e) => (
      <span className="flex min-w-0 flex-col items-start">
        <span className="text-caption-1-regular text-text-secondary">{resourceLabel(e.resource)}</span>
        <span className="max-w-full truncate">
          <RecordLink entry={e} />
        </span>
      </span>
    ),
  }),
];

/**
 * EntryDrawer: one access-log entry (`?entry=<id>`): the change (field,
 * from, to, through the kit's formatHistoryEntry), the record (opening its
 * own drawer where there is one), who did it, and any other details.
 * "Show every entry for this record" filters the log to it. Read-only.
 */
function EntryDrawer({ entry, entryId, isOpen, onClose, isLoading, error, onRetry, onFilterRecord }) {
  const e = entry;
  const d = e ? describeEntry(e) : null;
  const who = e ? whoOf(e) : null;
  const extra = e ? otherDetails(e.details) : [];
  const sections = e
    ? [
        d.kind === 'change'
          ? {
              id: 'change',
              title: d.isRevert ? 'Change (an undo)' : 'Change',
              content: (
                <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-2">
                  <dt className="text-text-secondary">Field</dt>
                  <dd>{d.fieldLabel}</dd>
                  <dt className="text-text-secondary">From</dt>
                  <dd className="min-w-0 break-words">{d.from || muted('None')}</dd>
                  <dt className="text-text-secondary">To</dt>
                  <dd className="min-w-0 break-words">{d.to || muted('None')}</dd>
                </dl>
              ),
            }
          : null,
        {
          id: 'record',
          title: 'Record',
          content: (
            <div className="flex flex-col gap-3">
              <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-2">
                <dt className="text-text-secondary">Type</dt>
                <dd>{resourceLabel(e.resource)}</dd>
                <dt className="text-text-secondary">Record</dt>
                <dd className="min-w-0 break-words">
                  <RecordLink entry={e} />
                </dd>
                <dt className="text-text-secondary">ID</dt>
                <dd className="min-w-0 break-all font-mono text-caption-1-regular">{e.resource_id || muted('—')}</dd>
              </dl>
              {e.resource_id ? (
                <div>
                  <Button variant="secondary" size="small" leadingIcon={RiFilter3Line} onClick={() => onFilterRecord(e)}>
                    Show every entry for this record
                  </Button>
                </div>
              ) : null}
            </div>
          ),
        },
        {
          id: 'who',
          title: 'Who',
          content: (
            <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-2">
              <dt className="text-text-secondary">Name</dt>
              <dd className="min-w-0 break-words">{e.actor?.name || muted('Not known')}</dd>
              <dt className="text-text-secondary">Email</dt>
              <dd className="min-w-0 break-all">{who.email || muted('Not known')}</dd>
              <dt className="text-text-secondary">Role</dt>
              <dd>{who.role || muted('—')}</dd>
              <dt className="text-text-secondary">When</dt>
              <dd>{d.when || muted('—')}</dd>
            </dl>
          ),
        },
        extra.length
          ? {
              id: 'more',
              title: 'More details',
              content: (
                <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-2">
                  {extra.map((x) => (
                    <div key={x.key} className="contents">
                      <dt className="text-text-secondary">{x.label}</dt>
                      <dd className="min-w-0 break-all">{x.value}</dd>
                    </div>
                  ))}
                </dl>
              ),
            }
          : null,
      ].filter(Boolean)
    : [];

  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={d ? d.title : undefined}
      aria-label={d ? undefined : 'Access log entry'}
      subtitle={d ? `${who.name}${d.when ? ` · ${d.when}` : ''}` : undefined}
      chips={
        e
          ? [
              { id: 'verb', label: verbOf(e.verb).label, color: verbOf(e.verb).color },
              { id: 'resource', label: resourceLabel(e.resource), color: 'gray' },
            ]
          : null
      }
      sections={sections}
      size="md"
      isLoading={!e && isLoading}
      error={!e && !isLoading && entryId ? error || 'This entry isn’t among the newest 300. Filter by its record or person to find it.' : null}
      onRetry={onRetry}
    />
  );
}

/** The panel's own fields: record id (typed, debounced) and "Since" (a day). */
function ExtraFilters({ record, setRecord, from, setFrom }) {
  return (
    <div className="flex flex-col gap-4 px-2">
      <Input label="Record ID" autoComplete="off" placeholder="Any record" value={record} onChange={setRecord} />
      <div className="flex flex-col gap-1">
        <DateField label="Since" value={from} onChange={setFrom} hint="India time, from the start of that day." />
        {from ? (
          <div>
            <Button variant="ghost" size="xs" onClick={() => setFrom('')} aria-label="Clear Since">
              Clear
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * AccessLogPage: /admin/access-log (admin redesign Phase 5; was
 * components/admin/AccessLogPage.jsx). Who viewed or changed a client, lead,
 * session or staff record, from GET /leads/access-log, paged (50 a page,
 * more on scroll), with record type, person (search), record id and "since"
 * sent to the server, so the CSV matches the table. Read-only. Each row's
 * record opens its own drawer where one exists (client drawer in place;
 * leads and bookings on their pages); the entry drawer is `?entry=<id>`
 * (`?open=` becomes `?entry=`). PARITY.md maps the old page. Must sit
 * inside <Suspense>; wraps itself in its own BoardRoot.
 */
export default function AccessLogPage() {
  return (
    <BoardRoot>
      <ClientDrawerProvider>
        <AccessLogBody />
      </ClientDrawerProvider>
    </BoardRoot>
  );
}

function AccessLogBody() {
  const f = useUrlFilters(ACCESS_LOG_SCHEMA);
  const [who, setWho] = useUrlSearch(f, 'who');
  const [record, setRecord] = useUrlSearch(f, 'record');
  const drawer = useDrawerParam(ENTRY_DRAWER_KEY);
  useOpenParam(ENTRY_DRAWER_KEY, drawer.open);
  const searchBox = useRef(null);

  // The URL filters as they are (fetchEntriesPage turns them into the query).
  const list = useInfiniteList({ params: f.params, pageSize: PAGE_SIZE, fetchPage: fetchEntriesPage });

  // A drawer opened on an entry that isn't on the pages loaded so far (a
  // link, ⌘K) looks in the newest 300 once.
  const onScreen = findEntry(list.rows, drawer.id);
  const lookUp = Boolean(drawer.id && !onScreen);
  const recent = useCachedLoad(...RECENT_CACHE, fetchRecentEntries, { enabled: lookUp && !list.isLoading });
  const entry = onScreen || findEntry(recent.data?.entries, drawer.id);

  const filtered = f.activeCount > 0;
  const extra = (
    <ExtraFilters record={record} setRecord={setRecord} from={f.filters.from || ''} setFrom={(d) => f.setFilter('from', d || '')} />
  );
  const filterRecord = (e) => {
    setRecord(String(e.resource_id));
    f.setFilters({ record: String(e.resource_id), resource: e.resource });
    drawer.close();
  };

  return (
    <>
      <div className="flex min-w-0 flex-col gap-6 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-title-1-semibold text-text-primary">Access log</h1>
            <p className="text-body-regular text-text-secondary">
              Who viewed or changed a client, lead, session or staff record, and when. Read-only.
            </p>
          </div>
          <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={list.reload} disabled={list.isLoading}>
            Refresh
          </Button>
        </header>

        <div className="flex min-w-0 items-start gap-4">
          <FilterPanel config={ACCESS_LOG_FILTER_CONFIG} filters={f} page={ACCESS_LOG_VIEWS_PAGE}>
            {extra}
          </FilterPanel>
          <AdminTable
            aria-label="Access log"
            className="min-w-0 flex-1"
            list={list}
            columns={COLUMNS}
            rowLabel={(e) => `${whoOf(e).name}: ${describeEntry(e).title}`}
            onRowClick={(e) => drawer.open(e.id)}
            onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
            search={
              <div ref={searchBox}>
                <SearchField aria-label="Filter by staff email" placeholder="Staff email" size="small" value={who} onChange={setWho} />
              </div>
            }
            toolbar={
              <FilterPanelButton config={ACCESS_LOG_FILTER_CONFIG} filters={f} page={ACCESS_LOG_VIEWS_PAGE}>
                {extra}
              </FilterPanelButton>
            }
            exportUrl={exportUrlFor(f.params)}
            exportFileName="access-log.csv"
            noun="entries"
            emptyIcon={RiFileListLine}
            emptyMessage={filtered ? 'No entries match these filters.' : 'Nothing logged yet.'}
            emptyActionLabel={filtered ? 'Clear filters' : undefined}
            onEmptyAction={filtered ? () => f.reset() : undefined}
          />
        </div>
      </div>

      <EntryDrawer
        entry={entry}
        entryId={drawer.id}
        isOpen={drawer.isOpen}
        onClose={drawer.close}
        isLoading={!entry && (list.isLoading || (lookUp && !recent.hasLoaded && !recent.error))}
        error={recent.error}
        onRetry={recent.reload}
        onFilterRecord={filterRecord}
      />
    </>
  );
}
