'use client';

import { useCallback, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import BoardRoot from '@/components/admin/BoardRoot';
import { ClientDrawerProvider } from '@/components/admin/clients/ClientLink';
import HomeNumbers, { PeriodPicker } from './HomeNumbers';
import { DEFAULT_PERIOD, PERIOD_KEY, formatRange, istYmd, parsePeriod, periodRange } from './homeFormat';
import MetricsSection from './MetricsSection';
import TodayQueue from './TodayQueue';
import useMetrics from './useMetrics';

/**
 * The period picker's value, kept in the URL as ?period= (7d, 30d, 90d,
 * month; the default 30d is left out). Written with history.replaceState,
 * which Next folds into useSearchParams: no navigation, no server request,
 * and other keys (?client=) are kept.
 */
function usePeriodParam() {
  const searchParams = useSearchParams();
  const period = parsePeriod(searchParams.get(PERIOD_KEY));
  const setPeriod = useCallback((next) => {
    if (typeof window === 'undefined') return;
    const qs = new URLSearchParams(window.location.search);
    const value = parsePeriod(next);
    if (value === DEFAULT_PERIOD) qs.delete(PERIOD_KEY);
    else qs.set(PERIOD_KEY, value);
    const search = qs.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`);
  }, []);
  return [period, setPeriod];
}

/**
 * HomePage: /admin (admin redesign S3.3, D3 B, D4). The period's KPIs as
 * one row at the top (HomeNumbers, period picker in the header), then the
 * day's action queue (TodayQueue), then the funnel and therapist utilisation
 * (MetricsSection). One GET /admin/metrics feeds both number parts.
 * Client names open the client drawer (`?client=`); sessions open their
 * booking on the Bookings page. The shell gates the page to admins and
 * superadmins. Reads the URL, so it sits under <Suspense>, and wraps itself
 * in its own BoardRoot. PARITY.md maps the old dashboard's parts.
 */
export default function HomePage() {
  const [period, setPeriod] = usePeriodParam();
  // Fixed while the page is open, so a period's range (and its cache key) holds still.
  const [today] = useState(() => istYmd());
  const range = periodRange(period, today);
  const metrics = useMetrics(range);
  const previous = metrics.data?.previous;
  const previousLabel = previous ? `vs ${formatRange(previous)}` : 'vs previous period';
  const dateLabel = new Date(`${today}T12:00:00+05:30`).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Kolkata',
  });

  return (
    <BoardRoot>
      <ClientDrawerProvider>
        <div className="flex flex-col gap-8 p-4 sm:p-6">
          <div className="flex flex-col gap-4">
            <header className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h1 className="text-title-1-semibold text-text-primary">Home</h1>
                <p className="text-body-regular text-text-secondary">{dateLabel}</p>
              </div>
              <div className="flex flex-col items-start gap-1 sm:items-end">
                <PeriodPicker period={period} onChange={setPeriod} />
                <p className="text-caption-1-regular text-text-secondary">
                  {formatRange(metrics.data?.period ?? range)}
                  {previous ? `, compared with ${formatRange(previous)}` : ''}
                </p>
              </div>
            </header>
            <HomeNumbers metrics={metrics} previousLabel={previousLabel} />
          </div>
          <div data-tour="home-queue">
            <TodayQueue />
          </div>
          <MetricsSection metrics={metrics} range={range} />
        </div>
      </ClientDrawerProvider>
    </BoardRoot>
  );
}
