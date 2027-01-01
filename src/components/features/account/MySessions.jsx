'use client';

/**
 * My sessions (/profile/sessions; Figma 10946:9917 upcoming, 10947:9915 past,
 * 10904:11208 empty; 1 Jan 2027).
 *
 *   refunds banner   on Past, only when the client has one open; it opens /profile/refunds
 *   tabs             Upcoming · Past (Segmented)
 *   upcoming         an UpcomingCard for every session still ahead, soonest first, then the
 *                    open session pack (Book next goes to /profile/packages)
 *   past             the past card: Done, Cancelled, Missed; it rates, says what was
 *                    refunded, or shows the reference; Details opens the session
 *   empty            Upcoming: "Nothing booked yet" and Find a therapist at the foot
 *
 * Live: the client's own sessions (/clients/sessions), refunds (/clients/refunds), packs
 * (/clients/packages) and the rating they leave (/clients/sessions/:id/feedback). The two
 * extras (refunds, packs) stay quiet when their read fails. After a change to a session
 * the list is read again, the URL staying (story 5.2).
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { clientApi } from '@/lib/api/client';
import { SessionCard } from '@/components/composites/SessionCard';
import { StateBlock } from '@/components/composites/StateBlock';
import { Segment, Segmented, SegmentedList } from '@/components/primitives/Segmented';
import { Skeleton } from '@/components/primitives/Skeleton';
import { TabPanel } from '@/components/primitives/Tabs';
import { goBack } from '@/lib/clientJourney';
import { money } from '@/lib/format';
import { IST } from '@/lib/sessionClock';
import { RefundsBanner } from './RefundsBanner';
import { isFailed, isOpen } from './refundState';
import { useChangeSheet } from './change/ChangeSheet';
import { Glass, MainButton, Plain, Screen, screenStyles as screen } from './Screen';
import { SessionPack } from './SessionPack';
import { UpcomingCard } from './UpcomingCard';
import { openPackOf, splitSessions } from './sessionData';
import { chipOf, nameOf, photoOf } from './shared';
import styles from './MySessions.module.css';

export { splitSessions };

export default function MySessions() {
  const router = useRouter();
  const [rows, setRows] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [pack, setPack] = useState(null);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(0);
  const [tab, setTab] = useState('upcoming');
  const [rating, setRating] = useState({});

  // The client's own zone, for the second clock on the cards (after hydration).
  const tz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || IST, []);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [s, r, k] = await Promise.all([
          clientApi.getSessions({ page: 1, limit: 100 }),
          clientApi.getRefunds().catch(() => null),
          clientApi.getClientPackages().catch(() => null),
        ]);
        if (!live) return;
        const list = s?.data?.sessions || s?.data || [];
        setRows(Array.isArray(list) ? list : []);
        const rl = r?.data?.refunds || [];
        setRefunds(Array.isArray(rl) ? rl : []);
        setPack(openPackOf(k?.data?.clientPackages || k?.data?.packages || []));
        setNow(Date.now());
        setStatus('ready');
      } catch {
        if (live) setStatus('error');
      }
    })();
    return () => { live = false; };
  }, [attempt]);

  // Story 5.1: a failed read is StateBlock's error; Try again puts the skeleton back.
  const retry = useCallback(() => {
    setStatus('loading');
    setAttempt((n) => n + 1);
  }, []);

  const { upcoming, past } = useMemo(() => splitSessions(rows, now), [rows, now]);

  const reread = useCallback(() => setAttempt((n) => n + 1), []);
  const change = useChangeSheet({ onChanged: reread, timeZone: tz });

  const openRefunds = useMemo(() => refunds.filter(isOpen), [refunds]);
  /* What was actually sent back, by session, so a cancelled card can say so. */
  const refundBySession = useMemo(() => {
    const m = new Map();
    refunds.forEach((r) => {
      if (String(r.status || '').toLowerCase() === 'refunded' || r.refunded_at) m.set(String(r.session_id), r);
    });
    return m;
  }, [refunds]);

  const rate = useCallback(async (id, stars) => {
    setRating((v) => ({ ...v, [id]: stars }));
    try { await clientApi.submitSessionFeedback(id, { rating: stars }); } catch { /* the stars stay; nothing else to say */ }
  }, []);

  /* The note is kept on the session (the same one Session details shows). */
  const noteSaved = useCallback((id, value) => {
    setRows((all) => all.map((x) => (x.id === id ? { ...x, client_note: value } : x)));
  }, []);

  const open = (id) => router.push(`/profile/sessions/${id}`);

  const pastCard = (s) => {
    const refund = refundBySession.get(String(s.id));
    const canRate = String(s.status || '').toLowerCase() === 'completed';
    return (
      <SessionCard
        key={s.id}
        therapist={{ name: nameOf(s.psychologist), photo: photoOf(s.psychologist) }}
        status={chipOf(s)}
        startsAt={s._at}
        bookingId={s.id}
        rating={canRate ? { value: rating[s.id] ?? s.rating ?? 0, onRate: (n) => rate(s.id, n) } : undefined}
        refunded={!canRate && refund
          ? `${money(refund.amount_refunded ?? refund.amount_suggested ?? refund.amount_paid, refund.currency)} refunded`
          : undefined}
        onViewDetails={() => open(s.id)}
      />
    );
  };

  const packCard = pack ? <SessionPack pack={pack} onBook={() => router.push('/profile/packages')} /> : null;
  const nothingBooked = status === 'ready' && upcoming.length === 0;

  const panel = (isPast) => {
    if (status === 'loading') {
      return <div className={screen.list} aria-busy="true" aria-label="Loading your sessions"><Skeleton shape="block" className={screen.skeleton} /><Skeleton shape="block" className={screen.skeleton} /></div>;
    }
    if (status === 'error') return <StateBlock state="error" onRetry={retry} />;
    if (isPast) {
      return past.length ? <div className={screen.list}>{past.map(pastCard)}</div> : <Plain>Nothing here yet.</Plain>;
    }
    if (nothingBooked) {
      return (
        <div className={styles.emptyWrap}>
          <div className={styles.empty}>
            <Glass name="online" size={72} />
            <p className={styles.emptyTitle}>Nothing booked yet</p>
            {past.length === 0 ? <p className={styles.emptyText}>Your first one starts with a hello</p> : null}
          </div>
          {packCard}
        </div>
      );
    }
    return (
      <div className={screen.list}>
        {upcoming.map((s) => (
          <UpcomingCard
            key={s.id}
            session={s}
            at={s._at}
            clientTimeZone={tz}
            onChange={change.open}
            onNoteSaved={(v) => noteSaved(s.id, v)}
            onOpen={() => open(s.id)}
          />
        ))}
        {packCard}
      </div>
    );
  };

  return (
    <Screen
      name="my-sessions"
      title="My sessions"
      onBack={() => goBack(router, '/profile')}
      help
      foot={nothingBooked && tab === 'upcoming' ? <MainButton href="/book-malayali-psychologists">Find a therapist</MainButton> : null}
      after={change.sheet}
    >
      <Segmented selectedKey={tab} onSelectionChange={setTab} className={styles.tabs}>
        <SegmentedList fullWidth aria-label="Your sessions" className={styles.tabList}>
          <Segment id="upcoming" className={styles.tab} thumbClassName={styles.thumb}>Upcoming</Segment>
          <Segment id="past" className={styles.tab} thumbClassName={styles.thumb}>Past</Segment>
        </SegmentedList>
        <TabPanel id="upcoming">{panel(false)}</TabPanel>
        <TabPanel id="past">
          <div className={styles.past}>
            {openRefunds.length > 0 ? (
              <RefundsBanner count={openRefunds.length} stuck={openRefunds.filter(isFailed).length} onOpen={() => router.push('/profile/refunds')} />
            ) : null}
            {panel(true)}
          </div>
        </TabPanel>
      </Segmented>
    </Screen>
  );
}
