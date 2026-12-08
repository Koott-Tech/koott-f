'use client';

import { RiArrowDownLine, RiArrowUpLine, RiSubtractLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { SegmentedControl, SegmentedControlItem } from '@/components/board/base/segmented-control/segmented-control';
import { Skeleton } from '@/components/board/base/skeleton/skeleton';
import { formatChange } from '@/components/admin/kit';
import { cx } from '@/lib/board/cx';
import { KPIS, PERIODS, kpiCards } from './homeFormat';

export function PeriodPicker({ period, onChange }) {
  return (
    <SegmentedControl
      aria-label="Period"
      selectedKeys={[period]}
      onSelectionChange={(keys) => {
        const [next] = [...keys];
        if (next) onChange(String(next));
      }}
    >
      {PERIODS.map((p) => (
        <SegmentedControlItem key={p.id} id={p.id}>
          {p.label}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}

const CELL = 'flex min-w-28 flex-1 snap-start flex-col gap-0.5 px-3 py-3 sm:min-w-[8.5rem] sm:px-4';

/** The change against the period before: arrow and percent, green when it is good news. */
function Change({ change, invert, previousLabel }) {
  if (typeof change !== 'number' || !Number.isFinite(change)) {
    return <span className="text-caption-1-medium text-text-secondary">—</span>;
  }
  const dir = change === 0 ? 'flat' : change > 0 ? 'up' : 'down';
  const good = dir === 'flat' ? null : (dir === 'up') !== invert;
  const Arrow = dir === 'up' ? RiArrowUpLine : dir === 'down' ? RiArrowDownLine : RiSubtractLine;
  return (
    <span
      data-direction={dir}
      className={cx(
        'inline-flex items-center gap-0.5 text-caption-1-medium tabular-nums',
        good === null ? 'text-text-secondary' : good ? 'text-status-lime-text' : 'text-status-rose-text',
      )}
    >
      <Arrow className="size-3.5" aria-hidden />
      <span className="sr-only">{dir === 'up' ? 'Up' : dir === 'down' ? 'Down' : 'No change'} </span>
      {formatChange(change)}
      <span className="sr-only"> {previousLabel}</span>
    </span>
  );
}

/**
 * HomeNumbers: the KPIs as one compact row at the top of Home, under the
 * page title (bookings, completed, revenue, new clients, new leads,
 * no-shows, cancelled), each with its change against the period before.
 * On narrow screens the row scrolls sideways instead of wrapping.
 * `metrics` is useMetrics' answer; a failure shows here with Try again.
 */
export default function HomeNumbers({ metrics, previousLabel }) {
  const { data, error, isLoading, reload } = metrics;
  return (
    <section aria-label="Numbers" data-tour="home-numbers">
      {error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-separator-border bg-background-full px-4 py-3">
          <p className="text-body-regular text-text-secondary">
            {`The numbers didn’t load. ${error.message || ''}`.trim()}
          </p>
          <Button variant="secondary" size="small" onClick={reload}>
            Try again
          </Button>
        </div>
      ) : (
        <dl
          aria-busy={isLoading || undefined}
          className="flex snap-x overflow-x-auto divide-x divide-separator-border rounded-xl border border-separator-border bg-background-full"
        >
          {data
            ? kpiCards(data).map((k) => (
                <div key={k.key} className={CELL} title={k.hint}>
                  <dt className="truncate text-caption-1-medium text-text-secondary">{k.label}</dt>
                  <dd className="text-title-3-semibold whitespace-nowrap text-text-primary tabular-nums">{k.value}</dd>
                  <dd>
                    <Change change={k.change} invert={k.invert} previousLabel={previousLabel} />
                  </dd>
                </div>
              ))
            : KPIS.map((k) => (
                <div key={k.key} className={CELL}>
                  <dt className="truncate text-caption-1-medium text-text-secondary">{k.label}</dt>
                  <dd>
                    <Skeleton className="my-1 h-6 w-20 rounded-md" />
                    <Skeleton className="h-3.5 w-12 rounded-md" />
                  </dd>
                </div>
              ))}
        </dl>
      )}
    </section>
  );
}
