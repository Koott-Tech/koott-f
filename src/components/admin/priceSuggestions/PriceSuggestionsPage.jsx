'use client';

import { useMemo, useState } from 'react';
import { RiCheckLine, RiCloseCircleLine, RiMoneyRupeeCircleLine, RiRefreshLine } from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Button } from '@/components/board/base/buttons/button';
import { AlertDialog } from '@/components/board/base/modal/modal';
import { toast } from '@/components/board/base/toast/toast';
import BoardRoot from '@/components/admin/BoardRoot';
import { AdminTable, FilterPanel, FilterPanelButton, formatWhen, readPage, textColumn, useInfiniteList, useUrlFilters } from '@/components/admin/kit';
import { clearTherapistOptionsCache } from '@/components/admin/bookings/useTherapistOptions';
import { clearTherapistCaches } from '@/components/admin/therapists/therapistsData';
import { adminApi } from '@/lib/api/staff';
import { noClearAnswer } from '@/lib/payouts';
import {
  FILTER_CONFIG,
  SCHEMA,
  alsoChanges,
  canApprove,
  canRefuse,
  changeLine,
  confirmText,
  offLine,
  planNote,
  replacesNote,
  sideLines,
  statusOf,
  switchesOff,
  therapistOf,
  whatOf,
} from './suggestionFormat';

const VIEWS_PAGE = 'price-suggestions';
/** It is decided: its row goes at once. */
const DECIDED = ['SUGGESTION_GONE', 'SUGGESTION_DECIDED'];
/** What the list shows no longer holds: it is emptied and read again. */
const LOAD_AGAIN = ['PLANS_CHANGED', 'DECISION_NOT_CERTAIN'];
/** koott-b's own words, for an answer that never came or that nobody can read. */
const NOT_CERTAIN = 'It is not certain that this was saved. Please reload the page and look.';
/** The price or the plan changed since: it stays open and can only be refused. */
const OUTDATED = ['PRICE_CHANGED', 'PLAN_GONE'];

const fetchPage = ({ page, limit, params }) => adminApi.getPriceSuggestions({ ...params, page, limit }).then((res) => readPage(res, 'suggestions'));

const small = (text) => (text ? <span className="text-caption-1-regular text-text-secondary">{text}</span> : null);
const Lines = ({ lines }) => (
  <span className="flex flex-col whitespace-nowrap tabular-nums">
    {lines.map((line, i) => (
      <span key={i}>{line}</span>
    ))}
  </span>
);
const Who = ({ by, at }) => (
  <span className="flex flex-col">
    {by?.name ? <span>{by.name}</span> : null}
    <span className="whitespace-nowrap text-caption-1-regular text-text-secondary">{formatWhen(at)}</span>
  </span>
);

const Plans = ({ heading, plans, line }) =>
  plans.length ? (
    <div>
      <p className="text-body-medium text-text-primary">{heading}</p>
      <ul className="list-disc pl-5">
        {plans.map((p) => (
          <li key={p.id}>{line(p)}</li>
        ))}
      </ul>
    </div>
  ) : null;

/** The confirm window's further facts: couple and validity, what it replaces, and for an approval the plans that change with it or go off. */
function Details({ suggestion, approving }) {
  const notes = [planNote(suggestion), replacesNote(suggestion)].filter(Boolean);
  const off = approving ? switchesOff(suggestion) : [];
  const also = approving ? alsoChanges(suggestion) : [];
  if (!notes.length && !also.length && !off.length) return null;
  return (
    <div className="flex flex-col gap-2 text-body-regular text-text-secondary">
      {notes.map((note) => (
        <p key={note}>{note}</p>
      ))}
      <Plans heading="Also changes:" plans={also} line={changeLine} />
      <Plans heading="Switches off:" plans={off} line={offLine} />
    </div>
  );
}

const columns = (reasons) => [
  textColumn('therapist', 'Therapist', { className: 'min-w-36', format: (_v, s) => <span className="text-body-medium text-text-primary">{therapistOf(s)}</span> }),
  textColumn('kind', 'Suggested', {
    className: 'min-w-48',
    format: (_v, s) => (
      <span className="flex flex-col">
        <span>{whatOf(s)}</span>
        {small(planNote(s))}
        {small(replacesNote(s))}
      </span>
    ),
  }),
  textColumn('old_price', 'Old price', { className: 'w-32', format: (_v, s) => <Lines lines={sideLines(s, 'old')} /> }),
  textColumn('new_price', 'New price', { className: 'w-32', format: (_v, s) => <Lines lines={sideLines(s, 'new')} /> }),
  textColumn('suggested_at', 'Suggested by', { className: 'w-36', format: (_v, s) => <Who by={s.suggested_by} at={s.suggested_at} /> }),
  textColumn('status', 'Status', {
    className: 'min-w-36',
    format: (_v, s) => (
      <span className="flex flex-col items-start gap-1">
        <Chip variant="caption" color={s.outdated ? 'neutral' : statusOf(s).color}>
          {s.outdated ? 'Outdated' : statusOf(s).label}
        </Chip>
        {s.outdated ? small(reasons[s.id]) : null}
        {s.decided_at ? <Who by={s.decided_by} at={s.decided_at} /> : null}
      </span>
    ),
  }),
];

/**
 * PriceSuggestionsPage: /admin/price-suggestions (canDecide: Approve and
 * Refuse, for Admin and the superadmin) and /hr/price-suggestions (the same
 * list without buttons), story 5.3. A price that HR suggests counts only once
 * Admin approves it; koott-b decides who may, the page only leaves the buttons
 * out. Another dashboard's address is one more page that renders this. Must sit
 * inside <Suspense> (it reads the URL); wraps itself in its own BoardRoot.
 */
export default function PriceSuggestionsPage({ canDecide = false }) {
  return (
    <BoardRoot>
      <PriceSuggestionsBody canDecide={canDecide} />
    </BoardRoot>
  );
}

function PriceSuggestionsBody({ canDecide }) {
  const f = useUrlFilters(SCHEMA);
  const list = useInfiniteList({ params: f.params, fetchPage });
  const { setRows } = list;
  const [reasons, setReasons] = useState({}); // koott-b's sentence for an outdated one, by id
  const [decided, setDecided] = useState(() => new Set()); // ids: a list that was asked for before the decision may still call them open
  // A list that could not be read again is not shown as if it still held; a next page that failed keeps its rows.
  const failed = Boolean(list.error) && !list.hasMore;
  const readAgain = () => {
    if (failed) setRows([]);
    list.reload();
  };
  const rows = failed ? [] : list.rows.filter((s) => !(s.status === 'open' && decided.has(s.id)));
  const shown = { ...list, rows, reload: readAgain };
  const cols = useMemo(() => columns(reasons), [reasons]);

  const [asking, setAsking] = useState(null); // { action: 'approve' | 'refuse', row }; stays while the window closes
  const [isAsking, setIsAsking] = useState(false);
  const ask = (action, row) => {
    setAsking({ action, row });
    setIsAsking(true);
  };
  const approving = asking?.action === 'approve';

  /** The other staff pages read the prices that count now. */
  const forgetPrices = () => {
    clearTherapistCaches();
    clearTherapistOptionsCache();
  };
  const isDecided = (id) => {
    setDecided((ids) => new Set(ids).add(id));
    list.reload();
  };

  const decide = async () => {
    if (!isAsking) return; // pressed while the window was already closing
    const { action, row } = asking;
    try {
      const res = await (action === 'approve' ? adminApi.approvePriceSuggestion(row.id, switchesOff(row).map((p) => p.id)) : adminApi.refusePriceSuggestion(row.id));
      if (!res?.success) throw new Error(NOT_CERTAIN);
      // An approval can say more (plans for a single session): it stays until it is closed.
      toast.success(res.message, action === 'approve' ? { duration: Infinity } : undefined);
      forgetPrices();
      isDecided(row.id);
    } catch (err) {
      const unclear = noClearAnswer(err);
      toast.error(unclear ? NOT_CERTAIN : err.message, { duration: Infinity });
      if (DECIDED.includes(err.code)) {
        forgetPrices();
        isDecided(row.id);
      } else if (OUTDATED.includes(err.code)) {
        forgetPrices(); // the price did change
        setReasons((all) => ({ ...all, [row.id]: err.message }));
        setRows((all) => all.map((r) => (r.id === row.id ? { ...r, outdated: true } : r)));
      } else if (unclear || LOAD_AGAIN.includes(err.code)) {
        forgetPrices(); // it may be saved
        setRows([]);
        list.reload();
      } else {
        throw err; // nothing was saved: the window stays for another try
      }
    }
  };

  return (
    <>
      <div className="flex min-w-0 flex-col gap-6 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-title-1-semibold text-text-primary">Price suggestions</h1>
            <p className="text-body-regular text-text-secondary">Until Admin approves a suggestion, clients see and pay the old price.</p>
          </div>
          <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={readAgain} disabled={list.isLoading}>
            Refresh
          </Button>
        </header>

        {list.error && !noClearAnswer(list.error) ? (
          <p role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
            {list.error.message}
          </p>
        ) : null}

        <div className="flex min-w-0 items-start gap-4">
          <FilterPanel config={FILTER_CONFIG} filters={f} page={VIEWS_PAGE} />
          <AdminTable
            aria-label="Price suggestions"
            className="min-w-0 flex-1"
            list={shown}
            columns={cols}
            rowLabel={(s) => `${therapistOf(s)}, ${whatOf(s)}`}
            primaryAction={
              canDecide
                ? (s) =>
                    canApprove(s)
                      ? { label: 'Approve', onAction: () => ask('approve', s) }
                      : canRefuse(s)
                        ? { label: 'Refuse', variant: 'secondary', onAction: () => ask('refuse', s) }
                        : null
                : undefined
            }
            rowActions={
              canDecide
                ? (s) =>
                    [
                      canApprove(s) ? { id: 'approve', label: 'Approve', icon: RiCheckLine, onAction: () => ask('approve', s) } : null,
                      canRefuse(s) ? { id: 'refuse', label: 'Refuse', icon: RiCloseCircleLine, isDanger: true, onAction: () => ask('refuse', s) } : null,
                    ].filter(Boolean)
                : undefined
            }
            toolbar={<FilterPanelButton config={FILTER_CONFIG} filters={f} page={VIEWS_PAGE} />}
            noun="suggestions"
            emptyIcon={RiMoneyRupeeCircleLine}
            emptyMessage={f.filters.status ? 'No price suggestions yet.' : 'No open price suggestions.'}
          />
        </div>
      </div>

      <AlertDialog
        isOpen={isAsking}
        onOpenChange={setIsAsking}
        variant={approving ? 'default' : 'danger'}
        icon={approving ? RiMoneyRupeeCircleLine : undefined}
        title={approving ? 'Approve this price?' : 'Refuse this price?'}
        description={asking ? confirmText(asking.row) : undefined}
        confirmLabel={approving ? 'Approve' : 'Refuse'}
        onConfirm={decide}
      >
        {asking ? <Details suggestion={asking.row} approving={approving} /> : null}
      </AlertDialog>
    </>
  );
}
