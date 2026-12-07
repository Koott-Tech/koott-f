'use client';

import { useMemo, useState } from 'react';
import { RiInboxLine } from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Button } from '@/components/board/base/buttons/button';
import { Skeleton } from '@/components/board/base/skeleton/skeleton';
import { EmptyState } from '@/components/admin/kit';
import { cx } from '@/lib/board/cx';
import { ago, leadChips, leadName, sourceText, stageOf } from './leadFormat';

const DRAG_TYPE = 'text/lead';

function LeadCard({ lead, onOpen, draggable }) {
  const chips = leadChips(lead, { withStage: false });
  return (
    <button
      type="button"
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_TYPE, String(lead.id));
        e.dataTransfer.effectAllowed = 'move';
      }}
      onClick={() => onOpen(lead)}
      className={cx(
        'flex w-full flex-col gap-1 rounded-xl border border-border-button-default bg-background-primary-default p-3 text-left shadow-xs',
        'transition-[border-color,background-color] duration-150 ease hover:border-border-button-hover hover:bg-background-primary-hover',
        'outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
        draggable && 'cursor-grab active:cursor-grabbing',
      )}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0 truncate text-body-medium text-text-primary">{leadName(lead)}</span>
        <span className="shrink-0 text-caption-1-regular text-text-tertiary">{ago(lead.created_at)}</span>
      </span>
      <span className="truncate text-caption-1-regular text-text-secondary">{sourceText(lead)}</span>
      {chips.length || lead.attribution?.label || lead.ownerName ? (
        <span className="mt-1 flex flex-wrap gap-1">
          {lead.attribution?.label ? (
            <Chip variant="caption" color="cyan" className="max-w-full justify-start" title={`Came from: ${lead.attribution.label}`}>
              <span className="truncate">{String(lead.attribution.label).replace(/ \(typed the address or a saved link\)$/, '')}</span>
            </Chip>
          ) : null}
          {chips.map((c) => (
            <Chip key={c.id} variant="caption" color={c.color} className="max-w-full justify-start">
              <span className="truncate">{c.label}</span>
            </Chip>
          ))}
          {lead.ownerName ? (
            <Chip variant="caption" color="soft" className="max-w-full justify-start">
              <span className="truncate">{lead.ownerName}</span>
            </Chip>
          ) : null}
        </span>
      ) : null}
    </button>
  );
}

function ColumnTitle({ stage, count }) {
  const s = stageOf(stage);
  return (
    <h2 className="flex items-center gap-2 px-1 text-body-medium text-text-primary">
      <span aria-hidden className={cx('size-2 shrink-0 rounded-full', s.dot)} />
      {s.label}
      <span className="text-caption-1-regular text-text-tertiary">{count}</span>
    </h2>
  );
}

function LoadingColumns({ count }) {
  return (
    <div role="status" aria-label="Loading leads" className="grid gap-3 lg:grid-cols-3">
      {Array.from({ length: Math.min(count, 3) }, (_, i) => (
        <div key={i} className="flex flex-col gap-2 rounded-2xl bg-background-secondary-default p-2.5">
          <Skeleton shape="text" className="h-4 w-24" />
          {[0, 1, 2].map((j) => (
            <Skeleton key={j} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * LeadBoard: the five-stage pipeline (admin redesign S3.4; the old
 * LeadsPipeline's board). From 1024px up, one column per stage in `stages`;
 * drag a card onto another column to move it (onMove(lead, stage): the page
 * moves it with Undo, or opens the drawer for Converted and Lost, which
 * need the convert step or a reason). Below 1024px, a list grouped by stage
 * (no dragging; the drawer changes the stage). A card click opens the lead.
 */
export default function LeadBoard({ leads, stages, isLoading, error, onRetry, onOpen, onMove, emptyMessage, onClear }) {
  const [over, setOver] = useState(null);
  const byStage = useMemo(() => {
    const map = Object.fromEntries(stages.map((s) => [s, []]));
    for (const l of leads) if (map[l.stage]) map[l.stage].push(l);
    return map;
  }, [leads, stages]);
  const shown = stages.reduce((n, s) => n + byStage[s].length, 0);

  if (error && !leads.length) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl border border-border-button-default p-6">
        <p className="text-body-medium text-text-primary">Couldn’t load the leads.</p>
        {error?.message ? <p className="text-body-regular text-text-secondary">{error.message}</p> : null}
        <Button variant="secondary" size="small" onClick={onRetry}>
          Retry
        </Button>
      </div>
    );
  }
  if (isLoading && !leads.length) return <LoadingColumns count={stages.length} />;
  if (!shown) {
    return (
      <EmptyState
        icon={RiInboxLine}
        message={emptyMessage}
        actionLabel={onClear ? 'Clear filters' : undefined}
        onAction={onClear}
      />
    );
  }

  const drop = (e, stage) => {
    e.preventDefault();
    setOver(null);
    const id = e.dataTransfer.getData(DRAG_TYPE);
    const lead = leads.find((l) => String(l.id) === id);
    if (lead && lead.stage !== stage) onMove(lead, stage);
  };

  return (
    <div aria-busy={isLoading || undefined}>
      {/* Laptop: the board */}
      <div
        className="hidden gap-3 lg:grid"
        style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))` }}
      >
        {stages.map((stage) => (
          <section
            key={stage}
            aria-label={stageOf(stage).label}
            data-stage={stage}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (over !== stage) setOver(stage);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setOver(null);
            }}
            onDrop={(e) => drop(e, stage)}
            className={cx(
              'flex min-w-0 flex-col gap-2 rounded-2xl p-2.5 transition-colors duration-150',
              over === stage ? 'bg-background-tertiary-hover ring-2 ring-border-focus-ring' : 'bg-background-secondary-default',
            )}
          >
            <ColumnTitle stage={stage} count={byStage[stage].length} />
            <ul className="flex max-h-[70vh] flex-col gap-2 overflow-y-auto">
              {byStage[stage].map((l) => (
                <li key={l.id}>
                  <LeadCard lead={l} onOpen={onOpen} draggable />
                </li>
              ))}
              {!byStage[stage].length ? (
                <li className="rounded-xl border border-dashed border-border-button-default px-3 py-6 text-center text-caption-1-regular text-text-tertiary">
                  No leads
                </li>
              ) : null}
            </ul>
          </section>
        ))}
      </div>
      {/* Phone and tablet: a list grouped by stage */}
      <div className="flex flex-col gap-4 lg:hidden">
        {stages.map((stage) =>
          byStage[stage].length ? (
            <div key={stage} className="flex flex-col gap-2">
              <ColumnTitle stage={stage} count={byStage[stage].length} />
              <ul className="flex flex-col gap-2">
                {byStage[stage].map((l) => (
                  <li key={l.id}>
                    <LeadCard lead={l} onOpen={onOpen} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null,
        )}
      </div>
    </div>
  );
}
