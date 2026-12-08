'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { RiEyeLine, RiInboxLine, RiLayoutColumnLine, RiTableLine, RiUserAddLine } from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Button } from '@/components/board/base/buttons/button';
import { SearchField } from '@/components/board/base/search-field/search-field';
import { SegmentedControl, SegmentedControlItem } from '@/components/board/base/segmented-control/segmented-control';
import { Switch } from '@/components/board/base/switch/switch';
import { toast } from '@/components/board/base/toast/toast';
import BoardRoot from '@/components/admin/BoardRoot';
import { ClientDrawerProvider } from '@/components/admin/clients/ClientLink';
import {
  AdminTable,
  FilterPanel,
  FilterPanelButton,
  clearHistoryCache,
  selectColumn,
  textColumn,
  toQueryString,
  useDebouncedValue,
  useDrawerParam,
  useInfiniteList,
  UpdatedAgo,
  useUrlFilters,
} from '@/components/admin/kit';
import { useAuth } from '@/contexts/AuthContext';
import { cx } from '@/lib/board/cx';
import LeadBoard from './LeadBoard';
import LeadDrawer from './LeadDrawer';
import { LeadForm, LeadTaskForm } from './LeadForms';
import { SCHEMA, VIEW_SCHEMA, boardApiParams, boardStages, filterConfig, toApiParams } from './leadFilters';
import { OPEN_STAGES, STAGES, ago, formatWhen, leadChips, leadName, meKeyOf, sourceLabel, stageOf } from './leadFormat';
import useLeadActions, { inverseStagePatch, stagePatch } from './useLeadActions';
import { findLeadById, makeFetchLeadPage, useLeadBoard } from './useLeadsData';

const SAVED_VIEWS_PAGE = 'leads';
const LIST_ENDPOINT = '/leads';
const PAGE_SIZE = 50;
/** The drawer's URL key: ?lead=<id>. Task links already use it. */
export const LEAD_DRAWER_KEY = 'lead';

const same = (a, b) => String(a) === String(b);

/* --------------------------------------------------------------- columns */

function stageOptions(row) {
  if (row.stage === 'converted') return [{ id: 'converted', label: 'Converted' }];
  const list = OPEN_STAGES.map((s) => ({ id: s, label: stageOf(s).label }));
  return row.stage === 'lost' ? [...list, { id: 'lost', label: 'Lost' }] : list;
}

function columns({ save }) {
  return [
    textColumn('name', 'Lead', {
      id: 'name',
      className: 'min-w-48',
      format: (_v, row) => (
        <span className="flex min-w-0 flex-col">
          <span className="text-body-medium text-text-primary">{leadName(row)}</span>
          <span className="truncate text-caption-1-regular text-text-secondary">
            {[row.phone, row.email].filter(Boolean).join(' · ') || '—'}
          </span>
        </span>
      ),
    }),
    // Inline edit with Undo (D20 E). Lost needs a reason and Converted the
    // convert step: both are in the drawer.
    selectColumn({
      key: 'stage',
      header: 'Stage',
      className: 'w-40',
      options: stageOptions,
      isDisabled: (row) => row.stage === 'converted',
      onChange: (row, value) => save(row, stagePatch(value)),
      inverse: (_result, row) => save(row, inverseStagePatch(row)),
      message: (row, value) => `${leadName(row)} moved to ${stageOf(value).label}.`,
    }),
    textColumn('source', 'Source', {
      className: 'min-w-36',
      format: (_v, row) => (
        <span className="flex min-w-0 flex-col">
          <span>{sourceLabel(row.source)}</span>
          {row.source_detail ? <span className="truncate text-caption-1-regular text-text-secondary">{row.source_detail}</span> : null}
        </span>
      ),
    }),
    textColumn('attribution', 'Came from', {
      id: 'came_from',
      className: 'min-w-32',
      format: (a) =>
        a?.label ? String(a.label).replace(/ \(typed the address or a saved link\)$/, '') : <span className="text-text-tertiary">—</span>,
    }),
    textColumn('ownerName', 'Owner', { className: 'min-w-32' }),
    textColumn('next_follow_up_at', 'Next follow-up', {
      className: 'w-44',
      format: (v, row) => {
        const chips = leadChips(row, { withStage: false });
        return (
          <span className="flex flex-col items-start gap-1">
            <span className="whitespace-nowrap">{formatWhen(v) || <span className="text-text-tertiary">—</span>}</span>
            {chips.map((c) => (
              <Chip key={c.id} variant="caption" color={c.color}>
                {c.label}
              </Chip>
            ))}
          </span>
        );
      },
    }),
    textColumn('created_at', 'Arrived', {
      className: 'w-28 whitespace-nowrap text-text-secondary',
      format: (v) => <span title={formatWhen(v)}>{ago(v)}</span>,
    }),
  ];
}

/* ------------------------------------------------------------------ page */

/**
 * LeadsPage: /admin/leads and /operations/leads (admin redesign S3.4; was
 * ops/LeadsPipeline). Two views of one filtered list, `?view=board` (the
 * default: the five-stage pipeline, drag to move) and `?view=table`
 * (infinite scroll, inline stage edit, CSV). Both read the same URL
 * filters (leadFilters.js), the filter panel with saved views, and open
 * the lead drawer (`?lead=<id>`; `?open=<id>` from Home, the inbox and ⌘K
 * becomes `?lead=`). PARITY.md maps the old page's actions. Must sit
 * inside <Suspense> (it reads the URL); wraps itself in its own BoardRoot.
 */
export default function LeadsPage() {
  return (
    <BoardRoot>
      {/* A converted lead's client opens in the client drawer, ?client=<id>. */}
      <ClientDrawerProvider>
        <LeadsBody />
      </ClientDrawerProvider>
    </BoardRoot>
  );
}

function LeadsBody() {
  const { user } = useAuth();
  const meKey = meKeyOf(user);
  const f = useUrlFilters(SCHEMA);
  const v = useUrlFilters(VIEW_SCHEMA);
  const view = v.filters.view === 'table' ? 'table' : 'board';
  const showClosed = v.filters.closed === '1';
  const drawer = useDrawerParam(LEAD_DRAWER_KEY);
  const [counts, setCounts] = useState(null);

  /* search: typed locally, debounced into the URL */
  const [typed, setTyped] = useState(f.filters.q);
  const debounced = useDebouncedValue(typed, 400);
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

  /* data: the board (one request) or the table (pages), only the one on screen */
  const apiParams = useMemo(() => toApiParams(f.params), [f.params]);
  const stages = useMemo(() => boardStages(f.params, showClosed), [f.params, showClosed]);
  const boardQuery = useMemo(() => boardApiParams(f.params, showClosed), [f.params, showClosed]);
  const board = useLeadBoard({ query: boardQuery, enabled: view === 'board', onCounts: setCounts });
  const fetchPage = useMemo(() => makeFetchLeadPage(setCounts), []);
  const list = useInfiniteList({ params: apiParams, pageSize: PAGE_SIZE, fetchPage, enabled: view === 'table' });

  /* a changed lead (the server's answer, or an optimistic one) shows everywhere */
  const [extra, setExtra] = useState(null);
  const { setLeads } = board;
  const { setRows } = list;
  const onLead = useCallback(
    (lead) => {
      if (!lead?.id) return;
      const swap = (rows) => rows.map((r) => (same(r.id, lead.id) ? { ...r, ...lead } : r));
      setLeads(swap);
      setRows(swap);
      setExtra((e) => (e && same(e.id, lead.id) ? { ...e, ...lead } : e));
      clearHistoryCache(lead.id);
    },
    [setLeads, setRows],
  );
  const actions = useLeadActions({ onLead });

  /* ?open=<id> → ?lead=<id> */
  const searchParams = useSearchParams();
  const { open: openDrawer } = drawer;
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const qs = new URLSearchParams(window.location.search);
    const open = qs.get('open');
    if (!open) return;
    qs.delete('open');
    qs.set(LEAD_DRAWER_KEY, open);
    window.history.replaceState(null, '', `${window.location.pathname}?${qs.toString()}${window.location.hash}`);
    openDrawer(open);
  }, [searchParams, openDrawer]);

  /* the drawer's lead: from the view on screen, else looked up by id */
  const drawerLead = drawer.id
    ? (board.leads.find((l) => same(l.id, drawer.id)) ??
      list.rows.find((l) => same(l.id, drawer.id)) ??
      (extra && same(extra.id, drawer.id) ? extra : null))
    : null;
  const viewLoading = view === 'board' ? board.isLoading : list.isLoading;
  const needLookup = Boolean(drawer.id) && !drawerLead && !viewLoading;
  const [lookup, setLookup] = useState({ id: null, status: 'idle', error: null });
  const [lookupTick, setLookupTick] = useState(0);
  useEffect(() => {
    if (!needLookup) return undefined;
    let live = true;
    const id = drawer.id;
    findLeadById(id)
      .then((lead) => {
        if (!live) return;
        if (lead) setExtra(lead);
        setLookup({ id, status: lead ? 'done' : 'missing', error: null });
      })
      .catch((error) => live && setLookup({ id, status: 'error', error }));
    return () => {
      live = false;
    };
  }, [needLookup, drawer.id, lookupTick]);
  const drawerLoading = !drawerLead && (viewLoading || !same(lookup.id, drawer.id) || lookup.status === 'loading');
  const drawerError = !drawerLead && same(lookup.id, drawer.id) && lookup.status === 'error' ? lookup.error : null;

  /* forms over the drawer */
  const [leadForm, setLeadForm] = useState(null); // { lead: null | lead }
  const [taskFor, setTaskFor] = useState(null);

  /* board: drop on a column */
  const moveFromBoard = useCallback(
    (lead, stage) => {
      if (stage === 'converted' || stage === 'lost') {
        // Converting has its own step and Lost needs a reason: both in the drawer.
        drawer.open(lead.id);
        toast.info(stage === 'converted' ? 'Convert the lead from here.' : 'Pick why the lead was lost, then press Lost.');
        return;
      }
      actions.changeStage(lead, stage);
    },
    [drawer, actions],
  );

  const reloadView = () => (view === 'board' ? board.reload() : list.reload());
  const clearAll = () => {
    f.reset();
    setTyped('');
  };

  const config = useMemo(() => filterConfig({ counts }), [counts]);
  const cols = useMemo(() => columns({ save: actions.save }), [actions.save]);
  const exportUrl = `${LIST_ENDPOINT}?${toQueryString(apiParams)}`;
  const picked = f.filters.stage;

  const search = (
    <div ref={searchBox}>
      <SearchField
        aria-label="Search leads"
        placeholder="Name, phone or email"
        size="small"
        value={typed}
        onChange={setTyped}
        isLoading={viewLoading && !!typed}
      />
    </div>
  );
  const filterButton = <FilterPanelButton config={config} filters={f} page={SAVED_VIEWS_PAGE} />;
  const tableToolbar = (
    <>
      {filterButton}
      <UpdatedAgo list={list} className="ml-auto" />
    </>
  );

  return (
    <>
      <div className="flex flex-col gap-6 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="text-title-1-semibold text-text-primary">Leads</h1>
            <p className="text-body-regular text-text-secondary">
              Every lead, from every source: New, Contacted, Follow-up, then Converted or Lost. Click one to call, move or convert it.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              aria-label="View"
              selectedKeys={[view]}
              onSelectionChange={(keys) => {
                const next = [...keys][0];
                if (next) v.setFilter('view', next);
              }}
            >
              <SegmentedControlItem id="board">
                <span className="inline-flex items-center gap-1.5">
                  <RiLayoutColumnLine className="size-4" aria-hidden />
                  Board
                </span>
              </SegmentedControlItem>
              <SegmentedControlItem id="table">
                <span className="inline-flex items-center gap-1.5">
                  <RiTableLine className="size-4" aria-hidden />
                  Table
                </span>
              </SegmentedControlItem>
            </SegmentedControl>
            <Button size="small" leadingIcon={RiUserAddLine} onClick={() => setLeadForm({ lead: null })}>
              Add lead
            </Button>
          </div>
        </header>

        {/* All leads by stage (the server's totals, not the filtered list). A click filters to that stage. */}
        <section aria-label="All leads by stage" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {STAGES.map((s) => {
            const on = picked.length === 1 && picked[0] === s.value;
            return (
              <button
                key={s.value}
                type="button"
                aria-pressed={on}
                onClick={() => f.setFilter('stage', on ? [] : [s.value])}
                className={cx(
                  'flex flex-col gap-1 rounded-xl border p-3 text-left transition-colors duration-150',
                  'outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                  on
                    ? 'border-border-button-active bg-background-tertiary-default'
                    : 'border-border-button-default bg-background-primary-default hover:bg-background-primary-hover',
                )}
              >
                <span className="flex items-center gap-1.5 text-caption-1-regular text-text-secondary">
                  <span aria-hidden className={cx('size-2 shrink-0 rounded-full', s.dot)} />
                  {s.label}
                </span>
                <span className="text-title-3-semibold tabular-nums text-text-primary">
                  {counts ? (counts.byStage?.[s.value] ?? 0).toLocaleString('en-IN') : '…'}
                </span>
              </button>
            );
          })}
        </section>

        <div className="flex items-start gap-4">
          <FilterPanel config={config} filters={f} page={SAVED_VIEWS_PAGE} />
          {view === 'table' ? (
            <AdminTable
              aria-label="Leads"
              className="min-w-0 flex-1"
              list={list}
              columns={cols}
              rowLabel={(row) => leadName(row)}
              onRowClick={(row) => drawer.open(row.id)}
              rowActions={(row) => [{ id: 'open', label: 'Open', icon: RiEyeLine, onAction: () => drawer.open(row.id) }]}
              onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
              exportUrl={exportUrl}
              exportFileName="leads.csv"
              search={search}
              toolbar={tableToolbar}
              noun="leads"
              emptyIcon={RiInboxLine}
              emptyMessage={f.activeCount ? 'No leads match these filters.' : 'No leads yet.'}
              emptyActionLabel={f.activeCount ? 'Clear filters' : 'Add lead'}
              onEmptyAction={f.activeCount ? clearAll : () => setLeadForm({ lead: null })}
            />
          ) : (
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-full sm:w-72">{search}</div>
                {filterButton}
                {picked.length ? null : (
                  <Switch isSelected={showClosed} onChange={(on) => v.setFilter('closed', on ? '1' : '')} size="sm">
                    <span className="text-body-regular text-text-secondary">Show converted &amp; lost</span>
                  </Switch>
                )}
                <span className="ml-auto text-caption-1-regular text-text-secondary" aria-live="polite">
                  {board.isLoading ? 'Loading…' : `${board.leads.length.toLocaleString('en-IN')} loaded${board.leads.length >= 1000 ? ' (the newest 1,000)' : ''}`}
                </span>
                <UpdatedAgo at={board.loadedAt} onRefresh={board.reload} isRefreshing={board.isLoading} />
              </div>
              <LeadBoard
                leads={board.leads}
                stages={stages}
                isLoading={board.isLoading}
                error={board.error}
                onRetry={reloadView}
                onOpen={(lead) => drawer.open(lead.id)}
                onMove={moveFromBoard}
                emptyMessage={f.activeCount ? 'No leads match these filters.' : 'No open leads. New ones land here.'}
                onClear={f.activeCount ? clearAll : undefined}
              />
            </div>
          )}
        </div>
      </div>

      <LeadDrawer
        leadId={drawer.id}
        isOpen={drawer.isOpen}
        onClose={drawer.close}
        lead={drawerLead}
        isLoading={drawerLoading}
        error={drawerError}
        onRetry={() => {
          setLookup({ id: drawer.id, status: 'loading', error: null });
          setLookupTick((n) => n + 1);
        }}
        actions={actions}
        meKey={meKey}
        onEdit={(lead) => setLeadForm({ lead })}
        onTask={(lead) => setTaskFor(lead)}
      />

      <LeadForm
        isOpen={Boolean(leadForm)}
        onClose={() => setLeadForm(null)}
        lead={leadForm?.lead ?? null}
        onSubmit={(body) => (leadForm?.lead ? actions.save(leadForm.lead, body) : actions.create(body))}
        onSaved={(lead) => {
          const wasNew = !leadForm?.lead;
          toast.success(wasNew ? 'Lead added.' : 'Lead saved.');
          if (wasNew) {
            reloadView();
            if (lead?.id) {
              setExtra(lead); // shown at once, while the list reloads
              drawer.open(lead.id);
            }
          }
        }}
      />
      <LeadTaskForm
        isOpen={Boolean(taskFor)}
        onClose={() => setTaskFor(null)}
        lead={taskFor}
        meKey={meKey}
        onSaved={() => toast.success('Task created.')}
      />
    </>
  );
}
