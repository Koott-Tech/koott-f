'use client';

import { useState } from 'react';
import { RiBarChartBoxLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Meter } from '@/components/board/base/meter/meter';
import { SegmentedControl, SegmentedControlItem } from '@/components/board/base/segmented-control/segmented-control';
import { Skeleton } from '@/components/board/base/skeleton/skeleton';
import { EmptyState, StatCard } from '@/components/admin/kit';
import { cx } from '@/lib/board/cx';
import {
  PERIODS,
  formatHours,
  formatIndianNumber,
  formatRange,
  funnelSteps,
  kpiCards,
  utilisationRows,
} from './homeFormat';
import useMetrics from './useMetrics';

/** Therapists listed before "Show all". */
export const UTILISATION_SHOWN = 8;

const CARD = 'flex min-w-0 flex-col gap-4 rounded-xl border border-separator-border bg-background-full p-4';

function PeriodPicker({ period, onChange }) {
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

function Kpis({ data, previousLabel }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {kpiCards(data).map((k) => (
        <StatCard
          key={k.key}
          label={k.label}
          value={k.value}
          change={k.change ?? undefined}
          invert={k.invert}
          changeLabel={previousLabel}
        />
      ))}
    </div>
  );
}

function Funnel({ funnel }) {
  const steps = funnelSteps(funnel);
  return (
    <section aria-labelledby="home-funnel" className={CARD}>
      <div className="flex flex-col gap-1">
        <h3 id="home-funnel" className="text-body-medium text-text-primary">
          Lead → repeat
        </h3>
        <p className="text-caption-1-regular text-text-secondary">Clients at each step in this period.</p>
      </div>
      <ol className="flex flex-col gap-3">
        {steps.map((s, i) => (
          <li key={s.key} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-body-regular text-text-primary">{s.label}</span>
              <span className="flex items-baseline gap-2">
                {s.conversion != null ? (
                  <span className="text-caption-1-medium text-text-secondary">
                    {s.conversion}% of {steps[i - 1].label.toLowerCase()}
                  </span>
                ) : null}
                <span className="text-body-medium text-text-primary tabular-nums">{formatIndianNumber(s.value)}</span>
              </span>
            </div>
            <div aria-hidden className="h-2.5 w-full overflow-hidden rounded-full bg-chart-track">
              <div
                className={cx('h-full rounded-full', ['bg-chart-1', 'bg-chart-7', 'bg-chart-2', 'bg-chart-4'][i])}
                style={{ width: `${Math.round(s.share * 1000) / 10}%` }}
              />
            </div>
          </li>
        ))}
      </ol>
      <p className="text-caption-1-regular text-text-secondary">
        Booked again: completed a session, then booked another within 30 days. For sessions completed in the last 30
        days this can still grow.
      </p>
    </section>
  );
}

function Utilisation({ list }) {
  const rows = utilisationRows(list);
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? rows : rows.slice(0, UTILISATION_SHOWN);
  return (
    <section aria-labelledby="home-utilisation" className={CARD}>
      <div className="flex flex-col gap-1">
        <h3 id="home-utilisation" className="text-body-medium text-text-primary">
          Therapist utilisation
        </h3>
        <p className="text-caption-1-regular text-text-secondary">
          Booked hours against open hours in their availability.
        </p>
      </div>
      {rows.length ? (
        <ul className="flex flex-col gap-3">
          {shown.map((r) => (
            <li key={r.id}>
              {r.meter != null ? (
                <Meter
                  label={r.name}
                  value={r.meter}
                  valueLabel={r.label}
                  description={`${formatHours(r.bookedHours)} booked of ${formatHours(r.openHours)} open`}
                  tone={r.rate > 1 ? 'warning' : 'accent'}
                  size="sm"
                />
              ) : (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-body-medium text-text-primary">{r.name}</span>
                    <span className="text-body-medium text-text-secondary">—</span>
                  </div>
                  <span className="text-caption-1-medium text-text-secondary">
                    No open hours set{r.bookedHours ? ` · ${formatHours(r.bookedHours)} booked` : ''}
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body-regular text-text-secondary">No therapists to show for this period.</p>
      )}
      {rows.length > UTILISATION_SHOWN ? (
        <Button variant="secondary" size="small" className="self-start" onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Show fewer' : `Show all ${rows.length}`}
        </Button>
      ) : null}
    </section>
  );
}

function MetricsSkeleton() {
  return (
    <div role="status" aria-label="Loading the numbers" className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    </div>
  );
}

/**
 * MetricsSection: the lower half of Home (D3 B, D4). A period picker (in the
 * URL as ?period=), KPI cards with change against the period before, the
 * lead → booked → completed → booked-again funnel, and therapist
 * utilisation. GET /admin/metrics, cached 60 s per period (useMetrics).
 */
export default function MetricsSection({ period, range, onPeriodChange }) {
  const { data, error, isLoading, reload } = useMetrics(range);
  const previous = data?.previous;
  const previousLabel = previous ? `vs ${formatRange(previous)}` : 'vs previous period';

  return (
    <section aria-labelledby="home-numbers" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="home-numbers" className="text-title-3-semibold text-text-primary">
            Numbers
          </h2>
          <p className="text-body-regular text-text-secondary">
            {formatRange(data?.period ?? range)}
            {previous ? `, compared with ${formatRange(previous)}` : ''}
          </p>
        </div>
        <PeriodPicker period={period} onChange={onPeriodChange} />
      </div>

      {isLoading ? <MetricsSkeleton /> : null}
      {error ? (
        <div className="rounded-xl border border-separator-border bg-background-full">
          <EmptyState
            icon={RiBarChartBoxLine}
            message={`The numbers didn’t load. ${error.message || ''}`.trim()}
            actionLabel="Try again"
            onAction={reload}
          />
        </div>
      ) : null}
      {data ? (
        <>
          <Kpis data={data} previousLabel={previousLabel} />
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <Funnel funnel={data.funnel} />
            <Utilisation key={`${range.from}|${range.to}`} list={data.utilisation} />
          </div>
        </>
      ) : null}
    </section>
  );
}
