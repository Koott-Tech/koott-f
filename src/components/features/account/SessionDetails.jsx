'use client';

/**
 * Session details (/profile/sessions/[id]) on shared parts and the 12 Dec design
 * (story 3.7; Figma 8063:4315 a session from a pack, 10101:11911 a single session,
 * 10229:16475 an upcoming one with its ⋮ menu). It replaced
 * sessions2/SessionDetails2.jsx and its injected SESSIONS2_CSS and ACCOUNT2_CSS.
 *
 *   lime hero        Back (✕ Close on an upcoming session), Help on WhatsApp, and
 *                    what became of the session, in a sentence
 *   rate             "How was your session?", once it is over (one tap saves it)
 *   the next card    an upcoming session: SessionCard "next" (IST first, the meeting
 *                    link, a note, Join inside its window) with the ⋮ menu (Add to
 *                    calendar, Reschedule, Change therapist, Cancel Booking)
 *   session info     therapist, Date, Session and, from a pack, Plan; a completed
 *                    single session ends with "Book a follow-up" (its therapist's page).
 *                    Not for an upcoming session: its next card carries all that
 *   pack             PackCard: Session Pack, Validity (3.14), the pips, "n/N left",
 *                    Book Follow-up (/profile/packages, as before)
 *   billing          Bill: fee, coupon, Total paid, and what the coupon saved
 *   invoice          downloads this session's receipt (or the receipts list for a pack)
 *   reference        booking id and when it was booked
 *   Reschedule or cancel   the change sheet (story 5.2; also from the ⋮ menu's Reschedule,
 *                    Change therapist and Cancel Booking); the page reads the session
 *                    again after a change
 *
 * The root carries data-k-skin="dec12" and every overlay portals inside it (the note
 * sheet, the ⋮ menu, the change sheet), so the lime primary, forest label and black-60 scrim reach them.
 *
 * Live, the same calls and bodies as before: /clients/sessions/:id, /clients/packages,
 * /clients/receipts (+ /receipts/:id/download), /clients/refunds (a cancelled pack session at ₹0 only), the calendar file and link at
 * /clients/sessions/:id/calendar(.ics), the rating at /clients/sessions/:id/feedback and
 * the note at /clients/sessions/:id/note. Times are India's (lib/sessionClock); the next
 * card adds the client's own zone after IST when it differs.
 */

import clsx from 'clsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { UNSAFE_PortalProvider } from 'react-aria';
import { clientApi } from '@/lib/api/client';
import { Bill, PriceRow } from '@/components/composites/Bill';
import { StateBlock } from '@/components/composites/StateBlock';
import { PackCard, packValidity } from '@/components/composites/PackCard';
import { SessionCard } from '@/components/composites/SessionCard';
import { Avatar } from '@/components/primitives/Avatar';
import { Button } from '@/components/primitives/Button';
import { Icon as KIcon } from '@/components/primitives/Icon';
import { IconButton } from '@/components/primitives/IconButton';
import { Skeleton } from '@/components/primitives/Skeleton';
import { Stars } from '@/components/primitives/Stars';
import { goBack, joinLabel, packLeftToBook, therapistProfileHref } from '@/lib/clientJourney';
import { useJoinWindow } from '@/lib/useJoinWindow';
import { IST } from '@/lib/sessionClock';
import { dayOf, money, stampOf, whenOf } from '@/lib/format';
import { SUPPORT_WHATSAPP } from '@/lib/contact';
import { httpsOnly, openHttps } from '@/lib/httpsLink';
import { refundedWithoutPrice } from './refundState';
import SessionNote from './SessionNote';
import { SessionMenu } from './SessionMenu';
import { useChangeSheet } from './change/ChangeSheet';
import { CopyButton, isCancelled, kindOf, minutesOf, nameOf, notOverYet, photoOf, placeOf, refOf, startOf, useCalendarActions } from './shared';
import shell from './account.module.css';
import styles from './SessionDetails.module.css';

const LIVE = ['booked', 'rescheduled', 'confirmed', 'pending'];

/* The receipt-check mark on View Invoice (Figma 8064:26074, solid, lime-500). */
const RECEIPT = (
  <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" className={styles.receipt}>
    <path fillRule="evenodd" clipRule="evenodd" fill="currentColor" d="M7.3 1.67h5.4c.67 0 1.23 0 1.68.03.47.04.9.12 1.3.33.63.32 1.14.83 1.46 1.46.2.4.29.83.33 1.3.03.45.03 1 .03 1.68V17.5a.83.83 0 0 1-1.32.67l-1.78-1.29-1.59 1.27a.83.83 0 0 1-1.01.02L10 16.86l-1.8 1.31a.83.83 0 0 1-1.01-.02L5.6 16.88l-1.78 1.29a.83.83 0 0 1-1.32-.67V6.47c0-.67 0-1.23.04-1.68.04-.47.12-.9.32-1.3.32-.63.83-1.14 1.46-1.46.4-.2.83-.29 1.3-.33.45-.03 1.01-.03 1.68-.03Zm6.2 5.59a.83.83 0 0 0-1.17-1.18l-3.16 3.16-1.08-1.08a.83.83 0 0 0-1.18 1.18l1.67 1.67c.33.32.85.32 1.18 0l3.75-3.75Z" />
  </svg>
);

/** The hero's heading and line, which say what became of this session (India's day). */
function heroFor(session, at) {
  const who = nameOf(session?.psychologist) || 'your therapist';
  const when = at ? whenOf(at, IST).split(' · ')[0] : '';
  const mins = minutesOf(session);
  const s = String(session?.status || '').toLowerCase();
  // Figma breaks the line before "on" (10229:16484, 8063:4315: two lines at 402); from 900 it runs on.
  if (s === 'completed') return ['Session completed', <>{mins} minutes with <strong>{who}</strong> <br className={shell.heroBreak} />on <strong>{when}</strong>.</>];
  if (isCancelled(session)) return ['Session cancelled', <>Your session with <strong>{who}</strong> on <strong>{when}</strong> was cancelled.</>];
  if (s === 'no_show' || s === 'missed') return ['Session missed', <>Nobody joined the session with <strong>{who}</strong> on <strong>{when}</strong>.</>];
  return ['Session Booked', <>{mins} minutes with <strong>{who}</strong> <br className={shell.heroBreak} />on <strong>{when}</strong>.</>];
}

/** Help on WhatsApp, with the session's India day and time in the message. */
function HelpButton({ at }) {
  const text = `Hi Koott, I have a question about my session on ${at ? whenOf(at, IST) : ''}.`;
  return (
    <Button kind="secondary" size="sm" iconStart="help-circle" className={shell.glassHelp}
      href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
      Help
    </Button>
  );
}

export default function SessionDetails({ sessionId }) {
  const router = useRouter();
  const rootRef = useRef(null);
  const [session, setSession] = useState(null);
  const [pack, setPack] = useState(null);
  /* The therapist's profile opens from a button here, so it is fetched ahead as a link would. */
  const profilePath = session?.psychologist ? therapistProfileHref(session.psychologist) : '';
  useEffect(() => { if (profilePath) router.prefetch?.(profilePath); }, [router, profilePath]);
  // Refunded, without a price of its own: its ₹0 lines are left out (refundState.js).
  const [priceless, setPriceless] = useState(false);
  // This session's receipt: 'loading' | 'error' | 'ready' (receipt may still be null then).
  const [receipt, setReceipt] = useState(null);
  const [receiptState, setReceiptState] = useState('loading');
  const [invoiceBusy, setInvoiceBusy] = useState(false);
  const [invoiceError, setInvoiceError] = useState('');
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [stars, setStars] = useState(0);
  const [rated, setRated] = useState(false);
  const [rateBusy, setRateBusy] = useState(false);
  const [rateError, setRateError] = useState('');
  // A failed save puts the stars back: the star group starts again from `stars`.
  const [starsKey, setStarsKey] = useState(0);
  const noteSaved = useCallback((value) => {
    setSession((s) => (s ? { ...s, client_note: value } : s));
  }, []);
  const calendar = useCalendarActions(session?.id);

  // The client's own zone, for the second clock on the next card (after hydration).
  const tz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || IST, []);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const r = await clientApi.getSession(sessionId);
        if (!live) return;
        const s = r?.data?.session || r?.data || null;
        if (!s) { setStatus('missing'); return; }
        // A cancelled pack session at ₹0: whether it was refunded decides if the ₹0 lines show.
        // Read first, so that they never come and go; a failed read leaves them as they were.
        let noPrice = false;
        if (isCancelled(s) && (s.package_id || s.package_group_id) && !Number(s.price) && !Number(s.amount)) {
          const rf = await clientApi.getRefunds().catch(() => null);
          if (!live) return;
          const list = rf?.data?.refunds;
          noPrice = (Array.isArray(list) ? list : []).some((r) => String(r.session_id) === String(s.id) && refundedWithoutPrice(s, r));
        }
        setPriceless(noPrice);
        setSession(s);
        setStars(Number(s.rating) || 0);
        setRated(Number(s.rating) > 0 || !!s.feedback);
        setStatus('ready');

        // The pack this session came from is an extra: the page is useful without
        // it, so it never blocks it. The receipt loads on its own (loadReceipt).
        const k = await clientApi.getClientPackages().catch(() => null);
        if (!live) return;
        const packs = k?.data?.clientPackages || k?.data?.packages || [];
        const group = s.package_group_id || s.package_id;
        setPack((Array.isArray(packs) ? packs : []).find((p) => p.id === group || p.package_id === s.package_id) || null);
      } catch (err) {
        // Story 5.1: koott-b's 404 is "not found", not a failed read.
        if (live) setStatus(err?.status === 404 ? 'missing' : 'error');
      }
    })();
    return () => { live = false; };
  }, [sessionId, attempt]);

  const retry = useCallback(() => {
    setStatus('loading');
    setAttempt((n) => n + 1);
  }, []);

  /* Story 5.2: Reschedule or cancel, and the ⋮ menu's Reschedule, Change therapist and
     Cancel Booking, open the change sheet on this page; after a change the session is
     read again (quietly: the page stays). */
  const reread = useCallback(() => setAttempt((n) => n + 1), []);
  const change = useChangeSheet({ onChanged: reread, timeZone: tz });
  const openChange = change.open;
  const menuChange = useCallback((key) => openChange(session, key), [openChange, session]);

  /* This session's receipt, from the client's receipts. Its own loading and error
     states, and a retry, so View invoice never just does nothing. */
  const loadReceipt = useCallback(async () => {
    setReceiptState('loading');
    setInvoiceError('');
    try {
      const rc = await clientApi.getReceipts();
      const list = rc?.data?.receipts || rc?.data || [];
      setReceipt((Array.isArray(list) ? list : []).find((x) => String(x.session_id) === String(sessionId)) || null);
      setReceiptState('ready');
    } catch {
      setReceiptState('error');
    }
  }, [sessionId]);

  useEffect(() => { loadReceipt(); }, [loadReceipt]);

  /* Receipts are per payment, kept on a pack's first session; a later session from a
     pack has none of its own, so its row points at the receipts list instead. */
  const packInvoice = receiptState === 'ready' && !receipt && !!session?.package_id;

  const openInvoice = useCallback(async () => {
    if (receiptState === 'error') { loadReceipt(); return; }
    if (packInvoice) { router.push('/profile/receipts'); return; }
    if (!receipt || invoiceBusy) return;
    setInvoiceBusy(true);
    setInvoiceError('');
    try {
      // An older receipt is a stored file; a newer one is built as a PDF on request.
      if (receipt.file_url) {
        openHttps(receipt.file_url, 'noopener');
        return;
      }
      const result = await clientApi.downloadReceipt(receipt.id);
      if (result?.blob) {
        const url = window.URL.createObjectURL(result.blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Receipt-${receipt.receipt_number || receipt.id}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => window.URL.revokeObjectURL(url), 1000);
      } else {
        throw new Error(result?.message || 'Could not download the invoice.');
      }
    } catch (err) {
      setInvoiceError(err?.message || 'Could not download the invoice. Try again.');
    } finally {
      setInvoiceBusy(false);
    }
  }, [receipt, receiptState, invoiceBusy, loadReceipt, packInvoice, router]);

  const at = useMemo(() => startOf(session), [session]);
  // Join opens 15 minutes before; the hook turns it on at that minute on a page left open.
  const { now: joinNow, joinable } = useJoinWindow(at);
  /* One tap saves the rating (the written feedback is optional on the server). If the
     save fails the stars go back to what they were and the error says so. */
  const rate = useCallback(async (n) => {
    if (rated || rateBusy) return;
    const before = stars;
    setStars(n);
    setRateBusy(true);
    setRateError('');
    try {
      await clientApi.submitSessionFeedback(sessionId, { rating: n });
      setRated(true);
    } catch (err) {
      setStars(before);
      setStarsKey((k) => k + 1);
      setRateError(err?.message || 'Your rating didn’t save. Try again.');
    } finally {
      setRateBusy(false);
    }
  }, [sessionId, stars, rated, rateBusy]);

  // Story 3.12: back through in-app history, else My sessions.
  const toSessions = useCallback(() => goBack(router, '/profile/sessions'), [router]);

  if (status === 'loading' || status === 'error' || status === 'missing') {
    return (
      <div className={shell.page} data-k-skin="dec12" data-session-details="" data-loading={status === 'loading' ? '' : undefined}>
        <div className={shell.shell}>
          <div className={shell.top}>
            <IconButton icon="chevron-left" aria-label="Go back" onPress={toSessions} />
          </div>
          <div className={shell.body}>
            {status === 'loading' ? <Skeleton shape="block" className={shell.skeleton} /> : status === 'error' ? (
              <StateBlock state="error" onRetry={retry} />
            ) : (
              <div className={shell.note}>
                <p className={shell.noteText}>We couldn’t find that session.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const [title, line] = heroFor(session, at);
  const who = session.psychologist;
  const state = String(session.status || '').toLowerCase();
  const over = state === 'completed';
  const upcoming = LIVE.includes(state) && !!at && notOverYet(session, at, joinNow);
  const meet = httpsOnly(session.google_meet_link || session.google_meet_join_url || session.google_calendar_link || '');
  // In person (Figma 8064:25753): the address and Directions instead of the link and Join.
  const place = placeOf(session);
  const fee = Number(session.price ?? session.amount) || 0;
  const off = Number(session.discount_amount) || 0;
  const paid = Number(session.amount ?? fee) || 0;
  const packTotal = Number(pack?.total_sessions || 0);
  const packLeft = packLeftToBook(pack);
  const fromPack = packTotal > 0 || !!(session.package_id || session.package_group_id);
  // A completed single session offers the next one with the same therapist (10101:12076).
  const followUp = over && !fromPack;

  const primary = place.inPerson
    /* Never disabled: directions are useful well before the session. With no
       address stored there is nowhere to point it. */
    ? (place.mapsUrl ? { label: 'Directions', href: place.mapsUrl } : null)
    /* It opens 15 minutes before; until then it says so rather than looking broken. */
    : { label: joinLabel({ at, now: joinNow, tz, hasLink: !!meet }), isDisabled: !meet || !joinable, onPress: () => openHttps(meet, 'noopener') };

  return (
    <UNSAFE_PortalProvider getContainer={() => rootRef.current}>
      <div className={clsx(shell.page, upcoming && styles.upcomingPage)} data-k-skin="dec12" data-session-details="" ref={rootRef}>
        <div className={clsx(shell.hero, upcoming && styles.heroFlat)}>
          <div className={shell.shell}>
            <div className={shell.top}>
              {upcoming
                ? <IconButton icon="x-close" aria-label="Close" className={shell.glass} onPress={toSessions} />
                : <IconButton icon="chevron-left" aria-label="Go back" className={shell.glass} onPress={toSessions} />}
              <HelpButton at={at} />
            </div>
            <div className={shell.heroText}>
              <h1 className={shell.heroTitle}>{title}</h1>
              <p className={shell.heroLine}>{line}</p>
            </div>
          </div>
        </div>

        <div className={shell.shell}>
          <div className={`${shell.body} ${styles.detail}`}>
            <div className={styles.main}>
              {over && (
                <section className={styles.rate} aria-labelledby="session-rate-title">
                  <h2 className={styles.panelTitle} id="session-rate-title">How was your session?</h2>
                  <Stars key={starsKey} input size={32} label="How was your session?" value={stars || undefined}
                    onChange={rate} isDisabled={rated || rateBusy} className={styles.stars} />
                  {rated && <span className={styles.k}>Thanks — your rating is saved.</span>}
                  {rateError && <span role="alert" className={styles.error}>{rateError}</span>}
                </section>
              )}

              {/* The next card, for a session that has not happened yet (Figma
                  10229:16475): both clocks, the meeting link, a note, the way in, and
                  the ⋮ menu. */}
              {upcoming && (
                <div className={styles.next}>
                  <SessionCard
                    variant="next"
                    therapist={{ name: nameOf(who), photo: photoOf(who), role: who?.designation || 'Psychologist' }}
                    startsAt={at}
                    clientTimeZone={tz}
                    meetUrl={place.inPerson ? '' : meet}
                    place={place}
                    note={session.type !== 'assessment' ? <SessionNote session={session} onSaved={noteSaved} /> : null}
                    primary={primary}
                    menu={<SessionMenu calendar={calendar} onChange={menuChange} />}
                    zoneTone="accent"
                  />
                  {calendar.busy && <span role="status" className={styles.k}>{calendar.busy === 'ics' ? 'Downloading…' : 'Opening…'}</span>}
                  {calendar.error && <span role="alert" className={styles.error}>{calendar.error}</span>}
                </div>
              )}

              {/* Session info, once the session is not ahead (8064:25742): an upcoming
                  one shows its therapist and time on the next card instead (10229:16475). */}
              {!upcoming && (
                <section className={styles.panel} aria-label="Session">
                  <button type="button" className={styles.who} onClick={() => router.push(therapistProfileHref(who))}>
                    <Avatar name={nameOf(who) || 'Your therapist'} src={photoOf(who) || undefined} size={44} decorative />
                    <span className={styles.whoText}>
                      <span className={styles.name}>{nameOf(who) || 'Your therapist'}</span>
                      <span className={styles.role}>{who?.designation || 'Psychologist'}</span>
                    </span>
                    <KIcon name="chevron-right" size={20} tone="muted" />
                  </button>
                  <div className={styles.rule} />
                  <div className={styles.kv}><span className={styles.k}>Date</span><span className={styles.v}>{whenOf(at, IST, true)}</span></div>
                  <div className={styles.kv}><span className={styles.k}>Session</span><span className={styles.v}>{kindOf(session)}</span></div>
                  {packTotal > 0 && (
                    <div className={styles.kv}>
                      <span className={styles.k}>Plan</span>
                      <span className={styles.v}>{`${packTotal} session pack · ${packLeft} left`}</span>
                    </div>
                  )}
                  {followUp && (
                    <>
                      <div className={styles.rule} />
                      <Button kind="primary" size="lg" fullWidth className={styles.followUp} onPress={() => router.push(therapistProfileHref(who))}>
                        Book a follow-up
                      </Button>
                    </>
                  )}
                </section>
              )}

              {packTotal > 0 && (
                <PackCard
                  total={packTotal}
                  left={packLeft}
                  validity={packValidity(pack)}
                  // Nothing left to book: no Book Follow-up.
                  onBook={packLeft > 0 ? () => router.push('/profile/packages') : undefined}
                />
              )}

              {/* Nothing stands under the heading then, on a wide screen. */}
              {!priceless && <section className={styles.section} aria-labelledby="session-billing-title">
                <h2 className={styles.panelTitle} id="session-billing-title">Billing details</h2>
                <Bill
                  roomy
                  totalLabel="Total paid"
                  total={money(paid, 'INR')}
                  saved={off > 0 ? `You saved ${money(off, 'INR')} on this booking` : null}
                  savedTone="green"
                  savedArt={(
                    <span className={shell.couponArt} aria-hidden="true">
                      <img src="/design/account/coupon-saved.svg" alt="" width={58} height={51} style={{ width: 58, height: 51 }} />
                    </span>
                  )}
                  className={styles.bill}
                >
                  <PriceRow label="Session fee" value={money(fee, 'INR')} />
                  {off > 0 && <PriceRow label={`Coupon ${session.coupon_code || ''}`.trim()} value={`− ${money(off, 'INR')}`} tone="success" />}
                </Bill>
              </section>}
            </div>

            <div className={styles.side}>
              <div className={styles.rowlist}>
                <button
                  type="button"
                  className={styles.row}
                  onClick={openInvoice}
                  disabled={receiptState === 'loading' || invoiceBusy || (receiptState === 'ready' && !receipt && !packInvoice)}
                  aria-busy={receiptState === 'loading' || invoiceBusy}
                >
                  {RECEIPT}
                  <span className={styles.rowText}>
                    {receiptState === 'loading' ? 'Finding your invoice…'
                      : receiptState === 'error' ? 'Couldn’t load the invoice · Retry'
                        : packInvoice ? 'Invoice is with your pack’s first booking'
                          : !receipt ? 'Invoice not ready yet'
                            : invoiceBusy ? 'Downloading…' : 'View Invoice'}
                  </span>
                  {receiptState === 'ready' && !receipt && !packInvoice ? null : <KIcon name="chevron-right" size={16} tone="muted" className={styles.chev} />}
                </button>
                {invoiceError && <span role="alert" className={styles.error}>{invoiceError}</span>}
              </div>

              <div className={styles.ids}>
                <div className={styles.idBlock}>
                  <span className={styles.idK}>Booking ID</span>
                  <span className={styles.idV}>
                    {refOf(session.id)}
                    <span className={styles.copy}><CopyButton value={String(session.id)} label="Copy the booking id" /></span>
                  </span>
                </div>
                <div className={styles.rule} />
                <div className={styles.idBlock}>
                  <span className={styles.idK}>Booked on</span>
                  <span className={styles.idV}>{stampOf(session.booking_created_at || session.created_at, IST) || dayOf(session.created_at, IST)}</span>
                </div>
              </div>

              {/* Not on a cancelled one (story 5.2). */}
              {!over && !isCancelled(session) && (
                <Button kind="secondary" size="lg" fullWidth onPress={() => openChange(session)}>
                  Reschedule or cancel
                </Button>
              )}
            </div>
          </div>
        </div>
        {change.sheet}
      </div>
    </UNSAFE_PortalProvider>
  );
}
