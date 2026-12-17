'use client';

/**
 * My sessions (/profile/sessions) on shared parts and the 12 Dec design (story 3.6;
 * Figma 8063:4171 the Past tab, 8064:26300 the next upcoming card, 8074:13727 the
 * note sheet). It replaced sessions2/Sessions2.jsx and its injected SESSIONS2_CSS.
 *
 *   top bar          Back (to /profile; 3.12 changes Back), and Help on WhatsApp
 *   title            "My sessions"
 *   refunds banner   only when the client has one open; it opens /profile/refunds
 *   tabs             Upcoming · Past (Segmented)
 *   empty            Upcoming: "No session booked yet.", Book a session, and the
 *                    Tele MANAS helpline line (/dashboard's, H98); Past: "Nothing here yet."
 *   cards            SessionCard: the next session in full (IST first, the meeting
 *                    link, a note, Join, View Details, and the ⋮ menu: story 5.2,
 *                    Figma 8064:26300); every other one compact, with
 *                    a footer that rates, shows the rating, says what was refunded,
 *                    or nothing
 *
 * The root carries data-k-skin="dec12" and every sheet portals inside it (the note
 * sheet, the ⋮ menu, the change sheet), so the lime primary, forest label and
 * black-60 scrim reach them.
 *
 * Live: the client's own sessions (/clients/sessions), their refunds
 * (/clients/refunds) and the rating they leave (/clients/sessions/:id/feedback), the
 * same calls and bodies as before. The next card's ⋮ menu (SessionMenu, Account's)
 * adds it to a calendar, and its Reschedule, Change therapist and Cancel Booking open
 * the change sheet here, the URL staying (story 5.2); the list is read again after a
 * change. No other card has the menu; View Details stays (A4).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { goBack } from '@/lib/clientJourney';
import { useRouter } from 'next/navigation';
import { UNSAFE_PortalProvider } from 'react-aria';
import { clientApi } from '@/lib/api/client';
import { SessionCard } from '@/components/composites/SessionCard';
import { StateBlock } from '@/components/composites/StateBlock';
import { Button } from '@/components/primitives/Button';
import { IconButton } from '@/components/primitives/IconButton';
import { Segment, Segmented, SegmentedList } from '@/components/primitives/Segmented';
import { Skeleton } from '@/components/primitives/Skeleton';
import { TabPanel } from '@/components/primitives/Tabs';
import { money } from '@/lib/format';
import { IST } from '@/lib/sessionClock';
import { SUPPORT_WHATSAPP, TELE_MANAS_LEAD, TELE_MANAS_PHONE, TELE_MANAS_TEL } from '@/lib/contact';
import { httpsOnly, openHttps } from '@/lib/httpsLink';
import SessionNote from './SessionNote';
import { RefundsBanner } from './RefundsBanner';
import { SessionMenu } from './SessionMenu';
import { useChangeSheet } from './change/ChangeSheet';
import { kindOf, nameOf, photoOf, placeOf, startOf, statusOf, useCalendarActions } from './shared';
import styles from './account.module.css';

/** The link the client joins on. Different bookings carry it under different names. */
const meetOf = (s) => httpsOnly(s?.google_meet_link || s?.google_meet_join_url || s?.meeting_link || s?.google_calendar_link || '');

const HELP_TEXT = 'Hi Koott, I need help with one of my sessions.';
const OPEN_REFUND = ['requested', 'pending', 'approved', 'processing', 'initiated'];
const LIVE = ['booked', 'rescheduled', 'confirmed', 'pending'];
const HOUR = 60 * 60 * 1000;

/**
 * Upcoming holds a session still ahead (or begun less than an hour ago) that nobody
 * has closed, soonest first; Past holds everything else, newest first.
 */
export function splitSessions(rows, now) {
  const up = [];
  const old = [];
  rows.forEach((x) => {
    const at = startOf(x);
    const open = LIVE.includes(String(x.status || '').toLowerCase());
    if (open && at && at.getTime() > now - HOUR) up.push({ ...x, _at: at });
    else old.push({ ...x, _at: at });
  });
  up.sort((a, b) => (a._at?.getTime() || 0) - (b._at?.getTime() || 0));
  old.sort((a, b) => (b._at?.getTime() || 0) - (a._at?.getTime() || 0));
  return { upcoming: up, past: old };
}

export default function MySessions() {
  const router = useRouter();
  const rootRef = useRef(null);
  const [rows, setRows] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(0);
  const [tab, setTab] = useState('upcoming');
  const [rating, setRating] = useState({});

  // The client's own zone, for the second clock on the next card (after hydration).
  const tz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || IST, []);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [s, r] = await Promise.all([
          clientApi.getSessions({ page: 1, limit: 100 }),
          clientApi.getRefunds().catch(() => null),
        ]);
        if (!live) return;
        const list = s?.data?.sessions || s?.data || [];
        setRows(Array.isArray(list) ? list : []);
        const rl = r?.data?.refunds || [];
        setRefunds(Array.isArray(rl) ? rl : []);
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

  /* Story 5.2: the next card's ⋮ menu (Account's): Add to calendar, and the change
     sheet at Reschedule, Change therapist or Cancel Booking; after a change the list
     is read again, quietly. */
  const next = upcoming[0] || null;
  const calendar = useCalendarActions(next?.id);
  const reread = useCallback(() => setAttempt((n) => n + 1), []);
  const change = useChangeSheet({ onChanged: reread, timeZone: tz });
  const openChange = change.open;
  const menuChange = useCallback((key) => openChange(next, key), [openChange, next]);

  const openRefunds = useMemo(
    () => refunds.filter((r) => OPEN_REFUND.includes(String(r.status || '').toLowerCase())),
    [refunds],
  );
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

  /* The note is kept on the session (the same one Account and Session details show). */
  const noteSaved = useCallback((id, value) => {
    setRows((all) => all.map((x) => (x.id === id ? { ...x, client_note: value } : x)));
  }, []);

  const open = (id) => router.push(`/profile/sessions/${id}`);

  const card = (s, isPast, isNext) => {
    const who = s.psychologist;
    const therapist = { name: nameOf(who), photo: photoOf(who) };
    if (isNext) {
      const meet = meetOf(s);
      // In person (Figma 8064:25753): the address and Directions instead of the link and Join.
      const place = placeOf(s);
      const primary = place.inPerson
        /* Never disabled: directions are useful well before the session. With no
           address stored there is nowhere to point it. */
        ? (place.mapsUrl ? { label: 'Directions', href: place.mapsUrl } : null)
        : { label: 'Join Session', isDisabled: !meet, onPress: () => openHttps(meet, 'noopener') };
      return (
        <SessionCard
          key={s.id}
          variant="next"
          therapist={{ ...therapist, role: who?.designation || kindOf(s) }}
          startsAt={s._at}
          clientTimeZone={tz}
          meetUrl={meet}
          place={place}
          note={<SessionNote session={s} onSaved={(v) => noteSaved(s.id, v)} />}
          primary={primary}
          menu={<SessionMenu calendar={calendar} onChange={menuChange} />}
          onViewDetails={() => open(s.id)}
        />
      );
    }
    const refund = refundBySession.get(String(s.id));
    const canRate = isPast && String(s.status || '').toLowerCase() === 'completed';
    const stars = rating[s.id] ?? s.rating ?? 0;
    return (
      <SessionCard
        key={s.id}
        therapist={therapist}
        kind={kindOf(s)}
        status={statusOf(s)}
        startsAt={s._at}
        bookingId={s.id}
        rating={canRate ? { value: stars, onRate: (n) => rate(s.id, n) } : undefined}
        refunded={!canRate && refund
          ? `${money(refund.amount_refunded ?? refund.amount_suggested ?? refund.amount_paid, refund.currency)} refunded`
          : undefined}
        onViewDetails={() => open(s.id)}
      />
    );
  };

  const panel = (key, list) => {
    const isPast = key === 'past';
    if (status === 'loading') {
      return <div className={styles.list}><Skeleton shape="block" className={styles.skeleton} /><Skeleton shape="block" className={styles.skeleton} /></div>;
    }
    if (status === 'error') {
      return <StateBlock state="error" onRetry={retry} />;
    }
    if (list.length === 0) {
      return (
        <div className={styles.note}>
          <p className={styles.noteText}>{isPast ? 'Nothing here yet.' : 'No session booked yet.'}</p>
          {!isPast && (
            <Button kind="primary" onPress={() => router.push('/book-malayali-psychologists')}>Book a session</Button>
          )}
          {/* H98: /dashboard's Tele MANAS line, word for word, in the note's own text
              style; the number keeps that colour, underlined (no new colour). */}
          {!isPast && (
            <p className={styles.noteText}>
              {TELE_MANAS_LEAD}{' '}<a className={styles.noteLink} href={TELE_MANAS_TEL}>{TELE_MANAS_PHONE}</a>.
            </p>
          )}
        </div>
      );
    }
    /* The design draws the session you are going to next in full. */
    return <div className={styles.list}>{list.map((s, i) => card(s, isPast, !isPast && i === 0))}</div>;
  };

  return (
    <UNSAFE_PortalProvider getContainer={() => rootRef.current}>
      <div className={styles.page} data-k-skin="dec12" data-my-sessions="" ref={rootRef}>
        <div className={styles.shell}>
          <div className={styles.top}>
            <IconButton icon="chevron-left" aria-label="Go back" onPress={() => goBack(router, '/profile')} />
            <Button
              kind="secondary"
              size="sm"
              iconStart="help-circle"
              className={styles.help}
              href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(HELP_TEXT)}`}
              target="_blank"
              rel="noreferrer"
            >
              Help
            </Button>
          </div>

          <div className={styles.title}><h1 className={styles.h1}>My sessions</h1></div>

          <div className={styles.body}>
            {openRefunds.length > 0 && (
              <RefundsBanner count={openRefunds.length} onOpen={() => router.push('/profile/refunds')} />
            )}

            <Segmented selectedKey={tab} onSelectionChange={setTab} className={styles.tabs}>
              <SegmentedList fullWidth aria-label="Your sessions" className={styles.tabList}>
                <Segment id="upcoming">Upcoming</Segment>
                <Segment id="past">Past</Segment>
              </SegmentedList>
              <TabPanel id="upcoming">{panel('upcoming', upcoming)}</TabPanel>
              <TabPanel id="past">{panel('past', past)}</TabPanel>
            </Segmented>
          </div>
        </div>
        {change.sheet}
      </div>
    </UNSAFE_PortalProvider>
  );
}
