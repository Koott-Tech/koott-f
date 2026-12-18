'use client';

/**
 * The registration card on an event's page (story 6.3 requirements 7 and 8;
 * Figma 10359:7658 and the states 10359:8100), tied to the signed-in user.
 *
 * The page's HTML is the same for everyone: the card draws the event's state
 * (Upcoming until it knows more). After it hydrates, a signed-in visitor's
 * registration is read (koott-b GET /events/:slug/registration); the join link
 * comes only from that answer, is kept in memory, and is shown only on the
 * Live card of a registered visitor.
 *
 * - Upcoming: "Request to join". Signed out, it opens the login sheet and,
 *   once signed in, sends the request with no second tap.
 * - Registered: "You're registered", "Add to calendar" (an .ics built in the
 *   browser) and "Cancel registration" (asks once, then DELETE).
 * - Live: registered, "Happening now" and "Join on Google Meet"; not
 *   registered, still "Request to join" (held question).
 * - Ended: "See upcoming events" (no ratings). Cancelled: the line and the
 *   refund line (lib/policy), "See other events".
 *
 * A refusal shows its line in the card with Try again. `preview` (the staff
 * editor's preview) draws the card with nothing to press.
 */
import { EVENTS_PATH, eventHref } from '@/lib/wixPaths';
import { useCallback, useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import AuthModal from '@/components/features/login/AuthModal';
import { PillButton, PillLink } from '@/components/sections/PillLink';
import { useOptionalAuth } from '@/contexts/AuthContext';
import { EVENT_COPY } from '@/data/eventsPage';
import { eventRegistrationApi } from '@/lib/api/client';
import { downloadIcs } from '@/lib/events/ics';
import { EVENT_CANCELLED_REFUND_LINE } from '@/lib/policy';
import styles from './EventPage.module.css';

const C = EVENT_COPY;

/** The line for a refusal (403 for a therapist's account, 409, 429, 503): koott-b's own, else the fallback. */
export function refusalLine(err) {
  const said = typeof err?.message === 'string' ? err.message.trim() : '';
  return said && err?.status && err.status !== 500 ? said : C.failed;
}

export function EventRegistration({ event, state, preview = false, onRegisteredChange }) {
  const auth = useOptionalAuth();
  const user = auth?.user || null;
  const authLoading = Boolean(auth?.isLoading);
  const [reg, setReg] = useState({ known: false, registered: false, joinUrl: null });
  const [busy, setBusy] = useState(null); // 'join' | 'cancel' | null
  const [error, setError] = useState(null); // { line, retry }
  const [confirming, setConfirming] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const pendingJoin = useRef(false);
  const slug = event.slug;

  const userId = user ? String(user.id ?? user._id ?? user.email ?? 'signed-in') : null;
  const apply = useCallback((r) => {
    setReg({ known: true, registered: Boolean(r?.registered), joinUrl: r?.registered ? r.joinUrl || null : null });
  }, []);

  // The signed-in visitor's registration, read after hydration (never on the server).
  useEffect(() => {
    if (preview || authLoading || !userId) return undefined;
    let off = false;
    eventRegistrationApi.get(slug).then((r) => { if (!off) apply(r); }).catch(() => { /* the card stays as it is */ });
    return () => { off = true; };
  }, [userId, authLoading, slug, preview, apply]);

  // Signed out, nothing is known (a sign-out forgets the answer; a sign-in reads it again).
  const known = Boolean(userId) && reg.known;
  const registered = known && reg.registered;
  useEffect(() => { onRegisteredChange?.(registered); }, [registered, onRegisteredChange]);

  const register = useCallback(async () => {
    setError(null);
    setBusy('join');
    try {
      apply(await eventRegistrationApi.register(slug));
    } catch (err) {
      if (err?.status === 401) { pendingJoin.current = true; setLoginOpen(true); }
      else setError({ line: refusalLine(err), retry: 'join' });
    } finally {
      setBusy(null);
    }
  }, [slug, apply]);

  const cancel = useCallback(async () => {
    setError(null);
    setConfirming(false);
    setBusy('cancel');
    try {
      apply(await eventRegistrationApi.cancel(slug));
    } catch (err) {
      setError({ line: refusalLine(err), retry: 'cancel' });
    } finally {
      setBusy(null);
    }
  }, [slug, apply]);

  const requestToJoin = () => {
    if (preview) return;
    if (!user) { pendingJoin.current = true; setLoginOpen(true); return; }
    register();
  };

  // Signed in from the login sheet: send the request with no second tap.
  const onSignedIn = () => {
    setLoginOpen(false);
    if (pendingJoin.current) { pendingJoin.current = false; register(); }
  };

  const retry = () => (error?.retry === 'cancel' ? cancel() : register());
  const errorBlock = error ? (
    <div className={styles.regError} role="alert">
      <p>{error.line}</p>
      <button type="button" className={styles.textButton} onClick={retry}>{C.tryAgain}</button>
    </div>
  ) : null;

  const login = loginOpen ? (
    <AuthModal open={loginOpen} onClose={() => { pendingJoin.current = false; setLoginOpen(false); }} onAuthSuccess={onSignedIn} preventReload />
  ) : null;

  let card;
  if (state === 'cancelled') {
    card = (
      <div className={clsx(styles.reg, styles.regCancelled)} data-reg-state="cancelled">
        <div className={styles.regHead}>
          <span className={clsx(styles.regIcon, styles.regIconAlert)} aria-hidden="true">!</span>
          <span className={styles.regText}>
            <span className={styles.regTitle}>{C.cancelledTitle}</span>
            <span className={styles.regLine}>{EVENT_CANCELLED_REFUND_LINE}</span>
          </span>
        </div>
        <PillLink href={EVENTS_PATH} full size="lg">{C.seeOther}</PillLink>
      </div>
    );
  } else if (state === 'ended') {
    card = (
      <div className={styles.regEnded} data-reg-state="ended">
        <PillLink href={EVENTS_PATH} full size="lg">{C.seeUpcoming}</PillLink>
      </div>
    );
  } else if (state === 'live' && registered) {
    card = (
      <div className={clsx(styles.reg, styles.regLive)} data-reg-state="live">
        <div className={styles.regHead}>
          <img src="/design/events/live-pulse.svg" alt="" width={36} height={36} style={{ width: 36, height: 36 }} className={styles.pulse} />
          <span className={styles.regText}>
            <span className={styles.regTitle}>{C.liveTitle}</span>
            {event.startTime ? <span className={styles.regLine}>{C.startedAt(event.startTime)}</span> : null}
          </span>
        </div>
        {reg.joinUrl ? (
          <a className={styles.joinButton} href={reg.joinUrl} target="_blank" rel="noopener noreferrer">
            <img src="/design/events/google-meet.svg" alt="" width={20} height={16.457} style={{ width: 20, height: 16.457 }} />
            {C.joinMeet}
          </a>
        ) : <p className={styles.regLine}>{C.registeredLine}</p>}
      </div>
    );
  } else if (registered) {
    card = (
      <div className={clsx(styles.reg, styles.regDone)} data-reg-state="registered">
        <div className={styles.regHead}>
          <span className={styles.regIcon} aria-hidden="true">✓</span>
          <span className={styles.regText}>
            <span className={styles.regTitle} role="status">{C.registeredTitle}</span>
            <span className={styles.regLine}>{C.registeredLine}</span>
          </span>
        </div>
        <PillButton tone="outline" full size="lg" onPress={() => downloadIcs({ ...event, url: `${window.location.origin}${eventHref(slug)}` })}>
          {C.addToCalendar}
        </PillButton>
        {confirming ? (
          <div className={styles.confirm}>
            <p className={styles.regLine}>{C.cancelConfirm}</p>
            <div className={styles.confirmActions}>
              <button type="button" className={styles.textButton} onClick={cancel} disabled={busy === 'cancel'}>{C.cancelYes}</button>
              <button type="button" className={styles.textButton} onClick={() => setConfirming(false)}>{C.cancelNo}</button>
            </div>
          </div>
        ) : (
          <button type="button" className={clsx(styles.textButton, styles.cancelLink)} onClick={() => setConfirming(true)} disabled={busy === 'cancel'}>
            {C.cancelRegistration}
          </button>
        )}
        {errorBlock}
      </div>
    );
  } else {
    card = (
      <div className={clsx(styles.reg, styles.regOpen)} data-reg-state="open">
        <h2 className={styles.regLabel}>{C.registration}</h2>
        <div className={styles.price}>
          <span className={styles.priceLine}>{C.confirmsLine}</span>
          <span className={styles.freePill}>{C.free}</span>
        </div>
        <PillButton full size="lg" onPress={requestToJoin} isDisabled={busy === 'join'} aria-disabled={preview || undefined}>
          {busy === 'join' ? C.joining : C.requestToJoin}
        </PillButton>
        {errorBlock}
      </div>
    );
  }

  return (
    <>
      <div className={styles.regSlot} data-registration={known ? (registered ? 'registered' : 'not-registered') : 'unknown'}>{card}</div>
      {login}
    </>
  );
}

export default EventRegistration;
