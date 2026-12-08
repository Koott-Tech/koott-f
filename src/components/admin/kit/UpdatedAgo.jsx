'use client';

import { useEffect, useState } from 'react';
import { RiRefreshLine } from '@remixicon/react';
import { cx } from '@/lib/board/cx';

/** "just now", "5 min ago", "2 h ago" for a time in ms. */
export function agoLabel(at, now = Date.now()) {
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  return `${h} h ago`;
}

// Re-render every 30 s so the label keeps up; no requests.
function useNow(step = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), step);
    return () => clearInterval(t);
  }, [step]);
  return now;
}

/**
 * UpdatedAgo: "Updated 5 min ago · Refresh" for a list that doesn't poll
 * (the admin API allows 100 requests per 15 minutes per person). Give it a
 * useInfiniteList result (`list`: loadedAt, isLoading, reload) or `at` +
 * `onRefresh` + `isRefreshing`. Shows nothing until the first load.
 */
export default function UpdatedAgo({ list, at = list?.loadedAt, onRefresh = list?.reload, isRefreshing = list?.isLoading, className }) {
  const now = useNow();
  if (!at) return null;
  // Five minutes or more reads as stale: the label darkens.
  const stale = now - at >= 5 * 60_000;
  return (
    <span data-tour="updated-ago" className={cx('inline-flex items-center gap-1.5 whitespace-nowrap text-caption-1-medium', className)}>
      <span className={stale ? 'text-text-primary' : 'text-text-secondary'} aria-live="off">
        {isRefreshing ? 'Updating…' : `Updated ${agoLabel(at, Math.max(now, at))}`}
      </span>
      <span aria-hidden className="text-text-tertiary">
        ·
      </span>
      <button
        type="button"
        onClick={onRefresh}
        disabled={isRefreshing}
        className={cx(
          'inline-flex items-center gap-1 rounded-sm text-text-secondary underline-offset-2 outline-none',
          'hover:text-text-primary hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring',
          'disabled:opacity-50',
        )}
      >
        <RiRefreshLine className={cx('size-3.5', isRefreshing && 'motion-safe:animate-spin')} aria-hidden />
        Refresh
      </button>
    </span>
  );
}
