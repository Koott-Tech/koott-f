'use client';

/**
 * Session details (/profile/sessions/[id]; Figma 10947:10030 a session that took place;
 * 10946:9917 the card of one still ahead; 31 Dec).
 *
 *   title          "Session with Irene", the day, time and length; Cancelled or Missed as
 *                  a chip under it
 *   ahead          UpcomingCard (IST first, the meeting link, a note, Join in its window, ⋮)
 *   rate           "How was it with Irene?", once it took place (one tap saves it)
 *   bill           the fee, the coupon, Paid
 *   invoice        this session's receipt as a PDF, or the receipts list for a pack
 *   Book again     the pack's next session (/profile/packages), else the therapist's page
 *   small print    the booking id with copy, and the day it was booked
 *   Reschedule or cancel   while it stands: the change sheet's four choices (change
 *                  therapist, and a late request to the team, are only there)
 *
 * Live, the same calls and bodies as before: /clients/sessions/:id, /clients/packages,
 * /clients/receipts (+ /receipts/:id/download), /clients/refunds (a cancelled pack session at ₹0 only), the calendar file and link at
 * /clients/sessions/:id/calendar(.ics), the rating at /clients/sessions/:id/feedback and
 * the note at /clients/sessions/:id/note. Times are India's (lib/sessionClock).
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { clientApi } from '@/lib/api/client';
import { StateBlock } from '@/components/composites/StateBlock';
import { Copy, SessionChip, sessionWhen, shortRef, SizedIcon } from '@/components/composites/SessionCard';
import { Button } from '@/components/primitives/Button';
import { Skeleton } from '@/components/primitives/Skeleton';
import { Stars } from '@/components/primitives/Stars';
import { goBack, packLeftToBook, therapistProfileHref } from '@/lib/clientJourney';
import { IST } from '@/lib/sessionClock';
import { dayOf, money } from '@/lib/format';
import { openHttps } from '@/lib/httpsLink';
import { BillCard } from './BillCard';
import { refundedWithoutPrice } from './refundState';
import { useChangeSheet } from './change/ChangeSheet';
import { Glass, MainButton, Plain, Screen, screenStyles as screen } from './Screen';
import { UpcomingCard } from './UpcomingCard';
import { firstNameOf, isLive } from './sessionData';
import { chipOf, isCancelled, minutesOf, notOverYet, startOf } from './shared';
import styles from './SessionDetails.module.css';

export default function SessionDetails({ sessionId }) {
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [pack, setPack] = useState(null);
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

  if (status !== 'ready') {
    return (
      <Screen name="session-details" title={status === 'loading' ? null : 'Session'} onBack={toSessions} help data-loading={status === 'loading' ? '' : undefined}>
        {status === 'loading' ? <Skeleton shape="block" className={screen.skeleton} />
          : status === 'error' ? <StateBlock state="error" onRetry={retry} />
            : <Plain>We couldn’t find that session.</Plain>}
      </Screen>
    );
  }

  const who = session.psychologist;
  const first = firstNameOf(who) || 'your therapist';
  const over = String(session.status || '').toLowerCase() === 'completed';
  const upcoming = isLive(session) && !!at && notOverYet(session, at, Date.now());
  const cancelled = isCancelled(session);
  const chip = upcoming || over ? null : chipOf(session);
  const fee = Number(session.price ?? session.amount) || 0;
  const off = Number(session.discount_amount) || 0;
  const paid = Number(session.amount ?? fee) || 0;
  // The pack's next session, or the same therapist's page.
  const again = packLeftToBook(pack) > 0 ? '/profile/packages' : therapistProfileHref(who);
  const booked = dayOf(session.booking_created_at || session.created_at, IST);
  const noInvoice = receiptState === 'ready' && !receipt && !packInvoice;

  return (
    <Screen
      name="session-details"
      title={`Session with ${first}`}
      line={at ? `${sessionWhen(at, { relative: false, clientTimeZone: tz })}, ${minutesOf(session)} minutes` : null}
      top={chip ? <div className={styles.chip}><SessionChip {...chip} /></div> : null}
      onBack={toSessions}
      help
      after={change.sheet}
    >
      <div className={styles.grid}>
        <div className={styles.column}>
          {upcoming && (
            <UpcomingCard session={session} at={at} clientTimeZone={tz} onChange={change.open} onNoteSaved={noteSaved} />
          )}

          {over && (
            <section className={`${screen.card} ${styles.rate}`} aria-labelledby="session-rate-title">
              <h2 className={styles.rateTitle} id="session-rate-title">{`How was it with ${first}?`}</h2>
              <Stars key={starsKey} input size={34} label={`How was it with ${first}?`} value={stars || undefined}
                onChange={rate} isDisabled={rated || rateBusy} className={styles.stars} />
              {rated && <span role="status" className={styles.quiet}>Thanks — your rating is saved.</span>}
              {rateError && <span role="alert" className={screen.error}>{rateError}</span>}
            </section>
          )}

          {!priceless && (
            <BillCard fee={money(fee, 'INR')} code={session.coupon_code} off={off > 0 ? money(off, 'INR') : ''} totalLabel="Paid" total={money(paid, 'INR')} />
          )}
        </div>

        <div className={styles.column}>
          <button
            type="button"
            className={`${screen.tapRow} ${styles.invoice}`}
            onClick={openInvoice}
            disabled={receiptState === 'loading' || invoiceBusy || noInvoice}
            aria-busy={receiptState === 'loading' || invoiceBusy}
          >
            <Glass name="receipt" size={44} />
            <span className={screen.tapText}>
              <span className={screen.tapTitle}>Invoice</span>
              <span className={screen.tapSub}>
                {receiptState === 'loading' ? 'Finding your invoice…'
                  : receiptState === 'error' ? 'Couldn’t load the invoice. Try again'
                    : packInvoice ? 'With your pack’s first booking'
                      : !receipt ? 'Not ready yet'
                        : invoiceBusy ? 'Downloading…' : 'PDF'}
              </span>
            </span>
            {noInvoice ? null : <SizedIcon name="chevron-right" size={17} />}
          </button>
          {invoiceError && <p role="alert" className={screen.error}>{invoiceError}</p>}

          {over ? <MainButton href={again}>Book again</MainButton> : null}

          {/* Not on a cancelled one (story 5.2). */}
          {!over && !cancelled && (
            <Button kind="secondary" size="lg" fullWidth onPress={() => change.open(session)}>
              Reschedule or cancel
            </Button>
          )}

          <div className={screen.small}>
            <span>ID {shortRef(session.id)} <Copy value={String(session.id)} label="Copy the booking id" /></span>
            {booked ? <span>Booked {booked}</span> : null}
          </div>
        </div>
      </div>
    </Screen>
  );
}
