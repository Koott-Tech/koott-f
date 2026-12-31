'use client';

/**
 * The unfinished booking (Figma 10904:8769 left halfway, 10904:9583 its time gone; 31 Dec),
 * shown first wherever therapist cards are listed (the listing through ResumeCard, Home,
 * condition pages) when this browser has one (lib/bookingDraft, localStorage only). There
 * is one draft at a time: starting a booking with another therapist replaces it.
 *
 *   it stands      "Finish your booking", the time and who with, "Continue to pay" once a
 *                  plan is chosen, "Continue booking" before; it opens Booking where it was left
 *   its time went  "Your time was taken" (someone else booked it) or "Your time has passed",
 *                  and "Pick a new time", which opens Booking on its calendar
 *   the cross      forgets the draft
 *
 * BookingFlow checks the time itself on Continue.
 */

import { SizedIcon } from '@/components/composites/SessionCard';
import { useEffect, useState } from 'react';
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

/** Booking's step for paying: the draft is past choosing a plan. */
const PAY_STEP = 3;

/** What the card says for a draft: its title, its line, the button, and whether the time is gone (`warn`). */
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
      line: suggestion ? `${capital(who)} has other times this week` : `See when ${who} is free`,
      action: 'Pick a new time',
      continueHref,
    };
  }
  return {
    warn,
    title: 'Finish your booking',
    line: draft.slot?.startsAt ? `${whenIn(draft.slot.startsAt, zoneOf(draft))} with ${who}` : `With ${who}`,
    action: !draft.closed && draft.planId && Number(draft.step) >= PAY_STEP ? 'Continue to pay' : 'Continue booking',
    continueHref,
  };
}
const capital = (words) => words.charAt(0).toUpperCase() + words.slice(1);

export default function ResumeBookingCard({ draft, slotState = 'ok', suggestion = null, onDismiss, onSeeOtherTimes }) {
  const r = resumeLines({ draft, slotState, suggestion });
  const t = draft.therapist || {};
  return (
    <article className={styles.card} aria-label="Resume your booking" data-resume-card="">
      <div className={styles.head}>
        {t.photo
          ? <img className={styles.photo} src={t.photo} alt="" width={46} height={46} style={{ width: 46, height: 46 }} />
          : <span className={`${styles.photo} ${styles.initials}`} aria-hidden="true">{firstNameOf(t).charAt(0).toUpperCase()}</span>}
        <span className={styles.who}>
          <span className={styles.title}>{r.title}</span>
          <span className={styles.line}>{r.line}</span>
        </span>
        <button type="button" className={styles.close} onClick={onDismiss} aria-label="Forget this booking">
          <SizedIcon name="x-close" size={18} />
        </button>
      </div>
      {r.warn
        ? <button type="button" className={styles.action} onClick={onSeeOtherTimes}>{r.action}</button>
        : <a className={styles.action} href={r.continueHref}>{r.action}</a>}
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
