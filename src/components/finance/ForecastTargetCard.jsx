'use client';

/**
 * Dashboard card: target, sales so far, forecast and what's left to reach the target, for the
 * months the dashboard filter covers (default: this month). Same numbers as Targets & Forecast.
 */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { RiArrowRightLine, RiFocus3Line } from '@remixicon/react';
import { Skeleton } from '@/components/board/base/skeleton/skeleton';
import { StatCard } from '@/components/admin/kit';
import { CARD } from './financeUi';
import { financeApi } from '@/lib/backendApi';
import { cachedRequest } from '@/lib/requestCache';

const inr = (n) => (n == null ? '—' : `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`);
const monthName = (ym) => new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

export default function ForecastTargetCard({ from, to }) {
  const pathname = usePathname() || '';
  const href = pathname.startsWith('/superadmin') ? '/superadmin/finance/targets' : '/finance/targets';
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let live = true;
    setErr('');
    cachedRequest(`forecast:${from}:${to}`, () => financeApi.getForecast({ from, to }))
      .then((r) => { if (!live) return; if (r?.success) setD(r.data); else setErr(r?.message || 'Could not load the forecast'); })
      .catch((e) => live && setErr(e?.message || 'Could not load the forecast'));
    return () => { live = false; };
  }, [from, to]);

  if (err) return <div role="alert" className={`${CARD} p-4 text-body-regular text-text-destructive`}>{err}</div>;
  if (!d) return <div role="status" aria-label="Loading forecast"><Skeleton className="h-36 rounded-xl" /></div>;

  const label = d.from === d.to ? monthName(d.from) : `${monthName(d.from)} – ${monthName(d.to)}`;
  const hasTarget = d.target != null && d.target > 0;
  const left = hasTarget ? Math.max(0, d.target - d.actual) : null;
  const reached = hasTarget && d.actual >= d.target;
  const pctBar = hasTarget ? Math.min(100, (d.actual / d.target) * 100) : 0;
  const fcMark = hasTarget && d.forecast != null ? Math.min(100, (d.forecast / d.target) * 100) : null;
  const onTrack = hasTarget && d.forecast != null ? d.forecast >= d.target : null;
  const forecastHint = d.method === 'days' ? `${d.days_used} of ${d.days_total} days`
    : d.method === 'months' ? `${d.months_used} of ${d.months_total} months` : d.method === 'finished' ? 'Final' : 'Not started';

  return (
    <div className={`${CARD} p-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-stat-card-icon-background p-2 text-accent-700"><RiFocus3Line className="size-4" aria-hidden /></span>
          <div>
            <h2 className="text-body-semibold text-text-primary">Target &amp; forecast</h2>
            <p className="text-caption-1-regular text-text-secondary">{label}</p>
          </div>
        </div>
        <Link href={href} className="flex items-center gap-1 text-body-medium text-accent-700 hover:underline">
          {hasTarget ? 'Details' : 'Set a target'} <RiArrowRightLine className="size-4" aria-hidden />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
        <Tile label="Target" value={inr(d.target)} hint={hasTarget ? `${d.target_months_set} of ${d.months.length} month${d.months.length > 1 ? 's' : ''} set` : 'Not set'} />
        <Tile label="Sales so far" value={inr(d.actual)} tone="text-accent-700" hint={hasTarget ? `${d.achieved_pct}% of target` : ' '} />
        <Tile label="Forecast" value={inr(d.forecast)} tone="text-accent-700"
          hint={onTrack == null ? forecastHint : `${forecastHint} · ${onTrack ? 'on track' : `short by ${inr(d.target - d.forecast)}`}`} />
        <Tile
          label="Left to reach target"
          value={!hasTarget ? '—' : reached ? 'Reached' : inr(left)}
          tone={!hasTarget ? 'text-text-primary' : reached ? 'text-accent-700' : 'text-text-destructive'}
          hint={!hasTarget ? 'Set a target to see this'
            : reached ? `${inr(d.actual - d.target)} over target`
              : d.needed?.each != null && d.needed.count > 0 ? `≈ ${inr(d.needed.each)} per ${d.needed.per}, ${d.needed.count} ${d.needed.per}${d.needed.count > 1 ? 's' : ''} left`
                : 'Period is over'}
        />
      </div>

      {hasTarget && (
        <div className="mt-4">
          <div className="relative h-3 rounded-full bg-chart-track overflow-visible" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pctBar)} aria-label="Sales so far against target">
            <div className={`h-3 rounded-full ${reached ? 'bg-accent-700' : 'bg-accent-700'}`} style={{ width: `${pctBar}%` }} />
            {fcMark != null && !reached && (
              <div className="absolute -top-1 h-5 w-0.5 bg-text-primary" style={{ left: `calc(${fcMark}% - 1px)` }} title={`Forecast ${inr(d.forecast)}`} />
            )}
          </div>
          <div className="mt-1.5 flex flex-wrap justify-between gap-2 text-caption-1-regular text-text-secondary">
            <span>{inr(d.actual)} of {inr(d.target)}</span>
            {fcMark != null && !reached && <span className="text-accent-700">| forecast {d.forecast_pct}% of target</span>}
          </div>
        </div>
      )}
    </div>
  );
}

function Tile({ label, value, hint, tone = 'text-text-primary' }) {
  return <StatCard label={label} value={value} hint={hint?.trim() ? hint : undefined} valueClassName={tone} />;
}
