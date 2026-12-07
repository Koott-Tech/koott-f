'use client';

import { createContext, Suspense, useContext, useMemo } from 'react';
import Link from 'next/link';
import { RiRefreshLine } from '@remixicon/react';
import { Button, buttonStyles } from '@/components/board/base/buttons/button';
import { useCachedLoad } from '@/components/admin/kit';
import { CARD, FIELD, KitPage, PageSpinner } from '@/components/admin/kit/pageUi';
import { COMPARISONS, compareLabel, istToday, presets, rangeLabel, resolve } from '@/components/marketing/dateRange';
import { cx } from '@/lib/board/cx';
import { ENVIRONMENTS, toResolveInput, withRange } from './analyticsRange';
import { marketingRequest } from './marketingApi';
import useAnalyticsRange from './useAnalyticsRange';

/**
 * The frame every /marketing analytics page shares (admin redesign S7.2):
 *
 *   export default function TrafficRoute() {
 *     return (
 *       <AnalyticsPage title="Traffic" description="…">
 *         <TrafficBody />          // uses useAnalytics() / useAnalyticsReport('traffic')
 *       </AnalyticsPage>
 *     );
 *   }
 *
 * AnalyticsPage is its own <Suspense> (the range lives in the URL) and a
 * KitPage (its own BoardRoot) with the range control in the header.
 * `controls` picks its parts: { dates, compare, env } (all on by default);
 * Real-time and Live feed show the environment only, Bookings & slots the
 * dates only. requireMeta={false}: the page doesn't read the analytics
 * tables (Bookings & slots), so it shows even when meta fails. It loads
 * /marketing/meta once per browser session (module cache, shared by every
 * analytics page), shows "Almost there" on a 503 NOT_MIGRATED, and renders
 * its children only once meta is in.
 */

const AnalyticsContext = createContext(null);

/**
 * useAnalytics() → { sel, setSel, ready, query, dates, today, env, envOptions,
 * meta, href(path) } inside an AnalyticsPage.
 * - sel: { range, from, to, compare, env } (analyticsRange.js).
 * - dates: dateRange.js resolve(): { preset, from, to, compare, prevFrom, prevTo }.
 * - href(path): a link to another analytics page that carries the range.
 */
export function useAnalytics() {
  const ctx = useContext(AnalyticsContext);
  if (!ctx) throw new Error('useAnalytics() needs an <AnalyticsPage> above it.');
  return ctx;
}

export const META_CACHE = 'marketing-meta';

/** GET /marketing/meta, once per browser session (failures are asked again). */
export function useMarketingMeta() {
  return useCachedLoad(META_CACHE, 'meta', () => marketingRequest('meta').then((j) => j.data), { ttl: Infinity });
}

/**
 * useAnalyticsReport(name, { extra }) → { data, updating, error, reload }:
 * GET /marketing/<name>?from&to&compare&env<extra> for the page's range
 * (highlights, traffic, report/<k> with its options in `extra`, as
 * "&grain=week"). Answers are cached for 30 s per range; while a new range
 * loads, the last data stays on screen with updating: true.
 */
export function useAnalyticsReport(name, { enabled = true, extra = '' } = {}) {
  const { dates, env, ready, meta } = useAnalytics();
  const key = `from=${dates.from}&to=${dates.to}&compare=${dates.compare}&env=${env}${extra}`;
  const r = useCachedLoad(`marketing-${name}`, key, () => marketingRequest(`${name}?${key}`).then((j) => ({ key, d: j.data })), {
    enabled: enabled && ready && Boolean(meta),
  });
  const fresh = r.data?.key === key ? r.data.d : null;
  return {
    data: fresh || r.data?.d || null,
    updating: Boolean(r.data) && !fresh && !r.error,
    error: r.error,
    reload: r.reload,
  };
}

/** A link styled as a BoardUI button (client-side navigation). */
export function LinkButton({ href, variant = 'secondary', size = 'small', icon: Icon, className = '', children, ...props }) {
  return (
    <Link href={href} className={cx(buttonStyles.base, buttonStyles.size[size], buttonStyles.variant[variant], className)} {...props}>
      {Icon ? <Icon className={buttonStyles.icon[size]} aria-hidden /> : null}
      <span className={buttonStyles.label[size]}>{children}</span>
    </Link>
  );
}

/** A text link in the accent colour. */
export function TextLink({ href, className = '', children, ...props }) {
  return (
    <Link href={href} className={cx('text-caption-1-medium text-accent-700 hover:underline focus-visible:underline', className)} {...props}>
      {children}
    </Link>
  );
}

const envLabel = (e) => e[0].toUpperCase() + e.slice(1);

export const ALL_CONTROLS = Object.freeze({ dates: true, compare: true, env: true });
/** Real-time and Live feed: no dates, only which data. */
export const ENV_ONLY = Object.freeze({ dates: false, compare: false, env: true });
/** Bookings & slots: the dates only (the ops reports have no comparison or test data). */
export const DATES_ONLY = Object.freeze({ dates: true, compare: false, env: false });

/** Date range, comparison and (when there is test data) environment. */
export function RangeControl({ controls = ALL_CONTROLS }) {
  const { sel, setSel, dates, today, envOptions } = useAnalytics();
  const opts = presets(today);
  const current = opts.find((o) => o.k === sel.range);
  const setDay = (key) => (e) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) setSel({ range: 'custom', from: dates.from, to: dates.to, [key]: e.target.value });
  };
  const showEnv = controls.env && envOptions.length > 1;
  if (!controls.dates && !controls.compare && !showEnv) return null;
  return (
    <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
      {controls.dates ? (
        <select
          aria-label="Date range"
          className={cx(FIELD, 'w-full sm:w-auto')}
          value={sel.range}
          onChange={(e) => {
            const v = e.target.value;
            setSel(v === 'custom' ? { range: 'custom', from: dates.from, to: dates.to } : { range: v, from: null, to: null });
          }}
        >
          {opts.map((o) => (
            <option key={o.k} value={o.k}>
              {o.label}
              {o.from ? ` (${rangeLabel(o.from, o.to)})` : ''}
            </option>
          ))}
        </select>
      ) : null}
      {controls.dates && sel.range === 'custom' ? (
        <span className="flex min-w-0 flex-wrap items-center gap-2">
          <input type="date" aria-label="From" className={FIELD} value={dates.from} max={today} onChange={setDay('from')} />
          <span className="text-caption-1-medium text-text-secondary">to</span>
          <input type="date" aria-label="To" className={FIELD} value={dates.to} max={today} onChange={setDay('to')} />
        </span>
      ) : null}
      {controls.compare ? (
        <select aria-label="Comparison" className={cx(FIELD, 'w-full sm:w-auto')} value={sel.compare} onChange={(e) => setSel({ compare: e.target.value })}>
          {COMPARISONS.map((c) => (
            <option key={c.k} value={c.k}>
              {c.label}
            </option>
          ))}
        </select>
      ) : null}
      {showEnv ? (
        <select aria-label="Data" className={cx(FIELD, 'w-full sm:w-auto')} value={sel.env} onChange={(e) => setSel({ env: e.target.value })}>
          {envOptions.map((e) => (
            <option key={e} value={e}>
              {envLabel(e)} data
            </option>
          ))}
        </select>
      ) : null}
      {controls.dates && current?.partial ? (
        <span className="text-caption-1-regular text-text-tertiary" title="Today is still running, so it holds part of a day.">
          Includes today
        </span>
      ) : null}
    </div>
  );
}

/** A message card: "Almost there", an error with Retry. */
export function Notice({ title, children, onRetry }) {
  return (
    <div role={onRetry ? 'alert' : undefined} className={cx(CARD, 'flex flex-col items-start gap-2 p-4')}>
      <h2 className="text-body-semibold text-text-primary">{title}</h2>
      {children ? <p className="text-body-regular text-text-secondary">{children}</p> : null}
      {onRetry ? (
        <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}

/**
 * Renders `children(data)` for a useAnalyticsReport() answer, or its
 * loading / "Almost there" / error state.
 */
export function ReportState({ report, children }) {
  if (report.error && !report.data) {
    if (report.error.notReady) return <Notice title="Almost there">{report.error.message}</Notice>;
    return (
      <Notice title="Couldn’t load this report" onRetry={report.reload}>
        {report.error.message}
      </Notice>
    );
  }
  if (!report.data) return <PageSpinner label="Loading analytics" />;
  return children(report.data);
}

function Frame({ title, description, controls, requireMeta, children }) {
  const { sel, ready, setSel, query } = useAnalyticsRange();
  const meta = useMarketingMeta();
  const today = meta.data?.today || istToday();
  const dates = useMemo(() => resolve(toResolveInput(sel), today), [sel, today]);
  const envOptions = useMemo(() => {
    const envs = meta.data?.environments || {};
    return ENVIRONMENTS.filter((e) => e === 'production' || envs[e] > 0 || e === sel.env);
  }, [meta.data, sel.env]);
  const ctx = useMemo(
    () => ({
      sel,
      setSel,
      ready,
      query,
      dates,
      today,
      env: sel.env,
      envOptions,
      meta: meta.data,
      href: (path) => withRange(path, sel),
    }),
    [sel, setSel, ready, query, dates, today, envOptions, meta.data],
  );

  let body;
  if (meta.error && !requireMeta) body = ready ? children : <PageSpinner label="Loading analytics" />;
  else if (meta.error?.notReady) body = <Notice title="Almost there">{meta.error.message}</Notice>;
  else if (meta.error) {
    body = (
      <Notice title="Couldn’t load analytics" onRetry={meta.reload}>
        {meta.error.message}
      </Notice>
    );
  } else if (!meta.data || !ready) body = <PageSpinner label="Loading analytics" />;
  else body = children;

  return (
    <AnalyticsContext.Provider value={ctx}>
      <KitPage
        title={title}
        description={description}
        actions={<RangeControl controls={controls} />}
      >
        {controls.dates ? (
          <p className="-mt-2 text-caption-1-medium text-text-secondary">
            {rangeLabel(dates.from, dates.to)}
            {controls.compare ? ` · ${compareLabel(dates)}` : ''}
          </p>
        ) : null}
        {controls.env && sel.env !== 'production' ? (
          <p className="rounded-xl bg-notification-information-background px-3 py-2 text-body-regular text-notification-information-foreground">
            Showing <b>{sel.env}</b> data (test traffic), not the live site.
          </p>
        ) : null}
        {body}
      </KitPage>
    </AnalyticsContext.Provider>
  );
}

/** An analytics page: Suspense, the shared range, meta, and the kit page frame. */
export default function AnalyticsPage({ title, description, controls = ALL_CONTROLS, requireMeta = true, children }) {
  return (
    <Suspense
      fallback={
        <KitPage title={title} description={description}>
          <PageSpinner label="Loading analytics" />
        </KitPage>
      }
    >
      <Frame title={title} description={description} controls={controls} requireMeta={requireMeta}>
        {children}
      </Frame>
    </Suspense>
  );
}
