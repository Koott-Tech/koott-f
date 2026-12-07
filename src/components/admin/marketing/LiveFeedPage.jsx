'use client';

import { useEffect, useState } from 'react';
import { RiPauseLine, RiPlayLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { CARD, PageSpinner } from '@/components/admin/kit/pageUi';
import { ago, liveCount, liveMeta, liveText } from '@/components/marketing/liveText';
import { cx } from '@/lib/board/cx';
import AnalyticsPage, { ENV_ONLY, TextLink, useAnalytics } from './AnalyticsFrame';
import useLivePulse from './useLivePulse';

/**
 * Live feed (/marketing/live): the newest key actions on the site, as they
 * happen (admin redesign S7.2; the old dashboard's live corner). GET
 * /marketing/live every 10 s while the tab is visible (useLivePulse); Pause
 * stops asking until Resume. New events are announced politely. Anonymous:
 * page groups, region and device only.
 */

const tone = (e) => (e.name === 'booking_completed' ? 'bg-state-success-base' : /failed/.test(e.name) ? 'bg-foreground-icon-error' : 'bg-accent-700');

/** Re-renders every 15 s, so "12s ago" keeps up; no request. */
function useTick(ms = 15_000) {
  const [, set] = useState(0);
  useEffect(() => {
    const t = setInterval(() => set((x) => x + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
}

function Feed() {
  const { env, href } = useAnalytics();
  const [paused, setPaused] = useState(false);
  const live = useLivePulse(env, !paused);
  useTick();
  return (
    <>
      <div className={cx(CARD, 'flex min-w-0 flex-wrap items-center gap-3 p-4')}>
        <span className={cx('size-2.5 rounded-full', live.activeNow && !paused ? 'bg-state-success-base motion-safe:animate-pulse' : 'bg-chart-neutral')} aria-hidden />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-body-semibold text-text-primary">{liveCount(live.activeNow)}</span>
          <span className="text-caption-1-regular text-text-secondary">
            {paused ? 'Paused: the feed is not updating.' : 'Updates every 10 seconds while this tab is open.'}
          </span>
        </span>
        <Button variant="secondary" size="small" leadingIcon={paused ? RiPlayLine : RiPauseLine} aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
          {paused ? 'Resume' : 'Pause'}
        </Button>
      </div>
      <section aria-labelledby="live-feed" className={cx(CARD, 'flex min-w-0 flex-col p-4')}>
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2">
          <h2 id="live-feed" className="text-body-semibold text-text-primary">
            Latest activity
          </h2>
          <TextLink href={href('/marketing/real-time')}>See real-time sessions</TextLink>
        </div>
        {!live.loaded && !paused ? (
          <PageSpinner label="Loading live activity" className="py-10" />
        ) : (
          <ol aria-label="Live activity" aria-live={paused ? 'off' : 'polite'} aria-relevant="additions" className="flex min-w-0 flex-col divide-y divide-separator-border">
            {live.feed.map((e) => (
              <li key={e.id} className="flex min-w-0 items-start gap-3 py-2.5">
                <span className={cx('mt-1.5 size-2 shrink-0 rounded-full', tone(e))} aria-hidden />
                <span className="flex min-w-0 flex-col">
                  <span className="text-body-medium text-text-primary">{liveText(e)}</span>
                  <span className="text-caption-1-regular text-text-tertiary">{[liveMeta(e), ago(e.at)].filter(Boolean).join(' · ')}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
        {live.loaded && !live.feed.length ? <p className="py-4 text-body-regular text-text-tertiary">No activity in the last 24 hours.</p> : null}
      </section>
    </>
  );
}

export default function LiveFeedPage() {
  return (
    <AnalyticsPage title="Live feed" description="Key actions on the site as they happen: bookings, payments, contact taps." controls={ENV_ONLY}>
      <Feed />
    </AnalyticsPage>
  );
}
