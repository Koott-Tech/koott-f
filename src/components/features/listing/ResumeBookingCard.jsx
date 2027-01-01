'use client';

/**
 * The unfinished booking (Figma 11014:10437 left halfway, 11014:10445 its time gone; 1 Jan
 * 2027): a small pill shown first wherever therapist cards are listed (the listing through
 * ResumeCard, Home, condition pages) when this browser has one (lib/bookingDraft,
 * localStorage only). There is one draft at a time: starting a booking with another
 * therapist replaces it.
 *
 *   it stands      the time, "Finish booking with Irene" and "Resume", which opens Booking
 *                  where it was left
 *   its time went  "Your time was taken" (someone else booked it) or "Your time has passed",
 *                  and "See times", which opens Booking on its calendar
 *   a swipe        to either side forgets the draft. So does its button, which is there for a
 *                  keyboard and a screen reader, and shows under a mouse
 *
 * BookingFlow checks the time itself on Continue.
 */

import { SizedIcon } from '@/components/composites/SessionCard';
import { useEffect, useRef, useState } from 'react';
import { firstNameOf } from '@/components/features/account/sessionData';
import { clearDraft, loadDraft, nearestFreeSlot, saveDraft } from '@/lib/bookingDraft';
import { hasSession } from '@/lib/api/session';
import { loadBookingTherapist } from '@/lib/bookingData';
import { isBookable } from '@/lib/notBookable';
import { zoneById } from '@/lib/bookingZones';
import { addDays, dayKey, fetchSlots } from '@/lib/sessionSlots';
import '@/styles/session-tokens.css';
import styles from './ResumeCard.module.css';

// The time is shown in the zone Booking resumes in (the one saved with the draft, else IST).
const zoneOf = (draft) => zoneById(draft.zone).tz;
const sameInstant = (a, b) => new Date(a).getTime() === new Date(b).getTime();

/**
 * This browser's unfinished booking, whether its time still stands, and — when it
 * doesn't — the nearest free time to offer instead.
 * The therapist may have left the public site, or take no bookings now (story 2.4): then
 * the card has no price (`draft.closed`), and a signed-out visitor is not shown it once
 * the therapist is gone (Continue would be a 404).
 * @returns {{ draft: object|null, slotState: 'ok'|'passed'|'taken', suggestion: object|null,
 *             dismiss: () => void, seeOtherTimes: () => void }}
 */
export function useBookingDraft() {
  const [draft, setDraft] = useState(null);
  const [slotState, setSlotState] = useState('ok');
  const [suggestion, setSuggestion] = useState(null);

  useEffect(() => {
    const d = loadDraft();
    setDraft(d);
    if (!d) return undefined;
    let off = false;
    const stop = () => { off = true; };
    loadBookingTherapist(d.slug)
      .then((t) => {
        if (off || (t && isBookable(t))) return;
        setDraft(t || hasSession() ? { ...d, closed: true } : null);
      })
      .catch(() => { /* can't tell: the booking page does */ });
    if (d.slotPassed) setSlotState('passed');
    if (!d.therapistId || (!d.slotPassed && !d.slot?.startsAt)) return stop;

    // Still free? Someone else may have booked it since. Look a week ahead so there is
    // something to suggest when that day is full.
    const tz = zoneOf(d);
    const anchor = d.slotPassed ? new Date().toISOString() : d.slot.startsAt;
    const fromKey = d.slotPassed ? dayKey(new Date(), tz) : dayKey(d.slot.startsAt, tz);
    const toKey = addDays(fromKey, 6);
    fetchSlots(d.therapistId, fromKey, toKey, d.kind || 'individual', tz)
      .then((map) => {
        if (off) return;
        if (!d.slotPassed) {
          if ((map[fromKey] || []).some((s) => sameInstant(s.startsAt, d.slot.startsAt))) return; // still free
          setSlotState('taken');
        }
        setSuggestion(nearestFreeSlot(map, anchor, tz));
      })
      .catch(() => { /* can't tell — leave it as saved; the booking flow re-checks */ });
    return stop;
  }, []);

  const dismiss = () => { clearDraft(); setDraft(null); };

  // All free times: drop the lost time first, so the booking opens on the calendar
  // without warning about it a second time.
  const seeOtherTimes = () => {
    if (!draft) return;
    const { slotPassed, previousSlot, ...rest } = draft;
    saveDraft({ ...rest, slot: null, step: 1 });
    window.location.href = `/book/${draft.slug}?resume=1`;
  };

  return { draft, slotState, suggestion, dismiss, seeOtherTimes };
}

/** "Fri, 1 Jan, 7:00 PM" in the draft's zone. */
const whenIn = (iso, tz) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true,
  }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.weekday}, ${p.day} ${p.month}, ${p.hour}:${p.minute} ${p.dayPeriod}`;
};

/** What the pill says for a draft: its title, its line, the button, and whether the time is gone (`warn`). */
export function resumeLines({ draft, slotState = 'ok', suggestion = null }) {
  const who = firstNameOf(draft.therapist) || 'your therapist';
  const continueHref = `/book/${draft.slug}?resume=1`;
  // Nothing to choose with someone who takes no bookings: Continue says so.
  const warn = !draft.closed && (slotState === 'passed' || slotState === 'taken');
  if (warn) {
    return {
      warn,
      title: slotState === 'taken' ? 'Your time was taken' : 'Your time has passed',
      // Only when the coming week was read and has one.
      line: suggestion ? `${capital(who)} has more this week` : `See when ${who} is free`,
      action: 'See times',
      continueHref,
    };
  }
  return {
    warn,
    title: draft.slot?.startsAt ? whenIn(draft.slot.startsAt, zoneOf(draft)) : 'Your booking',
    line: `Finish booking with ${who}`,
    action: 'Resume',
    continueHref,
  };
}
const capital = (words) => words.charAt(0).toUpperCase() + words.slice(1);

/** Further than this to a side, or this fast (px per ms), and the swipe forgets the booking. */
const SWIPE_PX = 96;
const SWIPE_SPEED = 0.5;

/** The pill follows the finger sideways; let go far or fast enough, it leaves and `onGone` runs. */
function useSwipeAway(onGone) {
  const [x, setX] = useState(0);
  const [held, setHeld] = useState(false);
  const from = useRef(null);
  const moved = useRef(false);
  const end = (e) => {
    const start = from.current;
    from.current = null;
    setHeld(false);
    if (!start) return;
    const dx = e.type === 'pointerup' ? e.clientX - start.x : 0;
    const speed = Math.abs(dx) / Math.max(e.timeStamp - start.at, 1);
    if (Math.abs(dx) > SWIPE_PX || (Math.abs(dx) > 30 && speed > SWIPE_SPEED)) onGone();
    else setX(0);
  };
  return {
    handlers: {
      onPointerDown: (e) => {
        if (e.button) return;
        from.current = { x: e.clientX, at: e.timeStamp };
        moved.current = false;
      },
      onPointerMove: (e) => {
        if (!from.current) return;
        const dx = e.clientX - from.current.x;
        if (!moved.current && Math.abs(dx) < 8) return; // a tap may tremble
        if (!moved.current) {
          moved.current = true;
          setHeld(true);
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }
        setX(dx);
      },
      onPointerUp: end,
      onPointerCancel: end,
      // A swipe that began on the button is not a press of it.
      onClickCapture: (e) => { if (moved.current) { e.preventDefault(); e.stopPropagation(); moved.current = false; } },
      onDragStart: (e) => e.preventDefault(),
    },
    style: x ? { transform: `translateX(${x}px)`, opacity: Math.max(1 - Math.abs(x) / 320, 0.2) } : undefined,
    held,
  };
}

export default function ResumeBookingCard({ draft, slotState = 'ok', suggestion = null, onDismiss, onSeeOtherTimes }) {
  const r = resumeLines({ draft, slotState, suggestion });
  const t = draft.therapist || {};
  const swipe = useSwipeAway(onDismiss);
  return (
    <article className={styles.card} aria-label="Resume your booking" data-resume-card="" data-held={swipe.held || undefined} style={swipe.style} {...swipe.handlers}>
      {t.photo
        ? <img className={styles.photo} src={t.photo} alt="" width={44} height={44} style={{ width: 44, height: 44 }} draggable={false} />
        : <span className={`${styles.photo} ${styles.initials}`} aria-hidden="true">{firstNameOf(t).charAt(0).toUpperCase()}</span>}
      <span className={styles.who}>
        <span className={styles.title}>{r.title}</span>
        <span className={styles.line}>{r.line}</span>
      </span>
      {r.warn
        ? <button type="button" className={styles.action} onClick={onSeeOtherTimes}>{r.action}</button>
        : <a className={styles.action} href={r.continueHref} draggable={false}>{r.action}</a>}
      <button type="button" className={styles.close} onClick={onDismiss} aria-label="Forget this booking">
        <SizedIcon name="x-close" size={14} />
      </button>
    </article>
  );
}

/**
 * Drop-in for any page that lists therapists: renders nothing without a draft.
 * `className` wraps the card (e.g. spacing above a carousel) only when it shows.
 */
export function ResumeBooking({ className = '' }) {
  const { draft, slotState, suggestion, dismiss, seeOtherTimes } = useBookingDraft();
  if (!draft) return null;
  const card = <ResumeBookingCard draft={draft} slotState={slotState} suggestion={suggestion} onDismiss={dismiss} onSeeOtherTimes={seeOtherTimes} />;
  return className ? <div className={className}>{card}</div> : card;
}
