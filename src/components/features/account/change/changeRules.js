/**
 * The rules for changing a session (story 5.2), moved out of ClientDashboard,
 * RescheduleModal, UpdateSheet, LateSheet and SwitchSheet with their words. Pure, so
 * they are unit-tested under any machine zone.
 *
 * koott-b decides every cancel, refund, reschedule and switch (CLIENT_CHANGE_HOURS,
 * default 24, the same number as lib/policy's CANCEL_WINDOW_HOURS). koott-f only picks
 * the step to show first, and routes koott-b's answer:
 *
 *   withinChangeWindow(session, now) fewer than the window's hours to the start
 *   firstStep(kind, session, now)   'time' | 'cancel' | 'switch' | 'late' | 'choices'
 *   teamCode(err)                   WITHIN_24H, NEEDS_TEAM, THERAPIST_NO_LONGER_AVAILABLE,
 *                                   else null (a dropped connection or a timeout never
 *                                   goes to the late step; it shows where it happened)
 *   isSlotTaken(err)                409 SLOT_TAKEN, or an answer without the code that
 *                                   says somebody else has the time
 *
 * Sessions are stored IST (scheduled_date + scheduled_time), so every day and time in
 * these words is India's, whatever the machine's zone.
 */

import { CANCEL_WINDOW_HOURS } from '@/lib/policy';
import { sessionLength } from '@/lib/sessionLengths';
import { firstNameOf } from '../sessionData';
import { nameOf, startOf } from '../shared';

const IST = 'Asia/Kolkata';
const HOUR = 3_600_000;

/** koott-b's codes that mean "our team does this one" (the late step). */
export const TEAM_CODES = ['WITHIN_24H', 'NEEDS_TEAM', 'THERAPIST_NO_LONGER_AVAILABLE'];

/** Hours from `now` to the session's start; null when it has no date. */
export function hoursToStart(session, now = Date.now()) {
  const at = startOf(session);
  return at ? (at.getTime() - now) / HOUR : null;
}

/** An assessment row (koott-b has no client change path for these yet: H83). */
export const isAssessment = (s) => s?.type === 'assessment' || s?.session_type === 'free_assessment';

/** A session from a package (SwitchSheet's test, as it was). */
export const isPackageSession = (s) => Boolean(
  s?.package_group_id || Number(s?.session_count) > 1 || String(s?.session_type || '').toLowerCase().includes('package'),
);

/**
 * The session starts inside the change window: fewer than CANCEL_WINDOW_HOURS hours
 * from now (koott-b's rule: hours < CLIENT_CHANGE_HOURS; exactly 24.0 h is outside).
 */
export function withinChangeWindow(session, now = Date.now()) {
  const h = hoursToStart(session, now);
  return h !== null && h < CANCEL_WINDOW_HOURS;
}

/** Inside the window, or a request of this kind already with the team. */
export function lateFor(kind, session, now = Date.now()) {
  if (session?.change_request?.kind === kind) return true;
  return withinChangeWindow(session, now);
}

/** What was paid for a session (koott-b sends the payment's amount, else the session's price). */
export const paidFor = (s) => Number(s?.amount ?? s?.price) || 0;

/**
 * What one session costs more with `therapist` than was paid (0: the same, below 0: less), or
 * null when the public list does not say: it gives the price of an individual session only.
 * A hint for the list; koott-b decides (409 NEEDS_TEAM).
 */
export function extraFor(session, therapist) {
  const price = Number(therapist?.individual_session_price || therapist?.price) || 0;
  const paid = paidFor(session);
  if (slotKindOf(session) !== 'individual' || !price || !paid) return null;
  return price - paid;
}

/** Why a dearer therapist is the team's to arrange: nothing can be paid for a change here. */
export const dearerReason = (therapist) => `${firstNameOf(therapist) || 'This therapist'}'s sessions cost more than you paid, so our team needs to arrange this switch.`;

const PACKAGE_REASON = 'This session is part of a package with your therapist, so our team needs to arrange the switch.';

/**
 * The step a change starts at (ClientDashboard's `act`): the late step inside the
 * window or when the team already has that request; a package session's switch goes
 * to the team with its reason; otherwise the kind's own step.
 */
export function firstStep(kind, session, now = Date.now()) {
  if (isAssessment(session)) return { step: 'choices' };
  if (lateFor(kind, session, now)) return { step: 'late', kind };
  if (kind === 'reschedule') return { step: 'time' };
  if (kind === 'cancel') return { step: 'cancel' };
  if (kind === 'switch') return isPackageSession(session) ? { step: 'late', kind, reason: PACKAGE_REASON } : { step: 'switch' };
  return { step: 'choices' };
}

/** The ⋮ menu's keys (SessionMenu) → the kind of change; anything else opens the choices. */
export const kindOfMenuKey = (key) => ({ reschedule: 'reschedule', 'change-therapist': 'switch', cancel: 'cancel' }[key] || null);

/* ── approval (RescheduleModal's rule, on India's clock) ─────────────────── */

export function needsApproval(session, now = Date.now()) {
  const count = Number(session?.reschedule_count) || 0;
  return withinChangeWindow(session, now) || count >= 1;
}

export function approvalReason(session, now = Date.now()) {
  const count = Number(session?.reschedule_count) || 0;
  const soon = withinChangeWindow(session, now);
  if (soon && count >= 1) return `This reschedule requires admin approval because the session is within ${CANCEL_WINDOW_HOURS} hours AND this is your 2nd or more reschedule.`;
  if (soon) return `This reschedule requires admin approval because the session is within ${CANCEL_WINDOW_HOURS} hours.`;
  if (count >= 1) return 'This reschedule requires admin approval because this is your 2nd or more reschedule.';
  return '';
}

/* ── koott-b's answers ───────────────────────────────────────────────────── */

export const teamCode = (err) => (err && TEAM_CODES.includes(err.code) ? err.code : null);

/* A change of therapist answers a taken time with a 409 and no code, in either of two
   sentences; moving onto the very start of another session is a 400 in koott-b before 5.8. */
const TAKEN_WORDS = { 409: /no longer (available|free)|is not free then/i, 400: /already booked by another session/i };
export const isSlotTaken = (err) => Boolean(err) && (
  (err.status === 409 && err.code === 'SLOT_TAKEN')
  || (!err.code && Boolean(TAKEN_WORDS[err.status]?.test(String(err.message || ''))))
);

/* ── what is sent ────────────────────────────────────────────────────────── */

/** PUT /clients/sessions/:id/reschedule (RescheduleModal's body): the slot's IST values. */
export const rescheduleBody = (session, slot, reason) => ({
  new_date: slot.date,
  new_time: slot.time,
  psychologist_id: session.psychologist_id,
  reason: reason || undefined,
});

/** POST /clients/sessions/:id/switch-therapist. */
export const switchBody = (therapist, slot) => ({ psychologist_id: therapist.id, new_date: slot.date, new_time: slot.time });

/**
 * The free starts to move a session with the same therapist: those cut for the length of
 * the session booked, by its package's stored type. An answer without one (no package, or
 * koott-b could not read it) says only whether the session is a couple's. koott-b before
 * story 5.8 answers a child specialist's type with 50-minute starts and takes a move to
 * any of them, so they stay offered: they are all she could move to until then.
 */
export const slotKindOf = (s) => sessionLength(s).type;

/**
 * The free starts with another therapist: the same. Only a consultation given to somebody
 * who is no psychiatrist asks for individual starts: they are all koott-b took there
 * before story 5.8, and it still takes them.
 */
export const switchKindOf = (s, therapist) => {
  const kind = slotKindOf(s);
  return kind.startsWith('psychiatry_') && !/psychiatrist/i.test(String(therapist?.designation || '')) ? 'individual' : kind;
};

/* ── today's words ───────────────────────────────────────────────────────── */

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** India's calendar day of an instant: "Thu, 10 Dec 2026" (ClientDashboard's dayLabel). */
export function istDay(at) {
  if (!at) return '—';
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: IST, year: 'numeric', month: 'numeric', day: 'numeric',
  }).formatToParts(at).map((x) => [x.type, x.value]));
  const dow = new Date(Date.UTC(+p.year, +p.month - 1, +p.day)).getUTCDay();
  return `${DOW[dow]}, ${+p.day} ${MON[+p.month - 1]} ${p.year}`;
}
/** "6:00 pm" (ClientDashboard's timeLabel, as Chrome drew its en-IN time; built from
    en-US parts so every engine writes it the same). */
export const istTime = (at) => (at
  ? new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: IST }).format(at)
    .replace(/\s*(AM|PM)$/, (_, m) => ` ${m.toLowerCase()}`)
  : '—');
const istTimeUpper = (at) => istTime(at).toUpperCase();

const whoOf = (s) => nameOf(s?.psychologist) || 'Your therapist';

/** "Meera Nair · Thu, 10 Dec 2026 · 6:00 pm": the session the sheet is about. */
export function sessionLine(session) {
  const at = startOf(session);
  return `${whoOf(session)} · ${istDay(at)} · ${istTime(at)}`;
}
/** "Thu, 10 Dec 2026 · 6:00 PM": the Change Date & Time row. */
export const whenLine = (session) => { const at = startOf(session); return `${istDay(at)} · ${istTimeUpper(at)}`; };

const WHAT = { cancel: 'cancel', reschedule: 'reschedule', switch: 'change the therapist for' };
/** The WhatsApp message to Operations (LateSheet's). */
export function opsText(kind, session) {
  const at = startOf(session);
  return `Hi Koott, I'd like to ${WHAT[kind] || 'change'} my session with ${whoOf(session)} on ${istDay(at)} at ${istTime(at)}.`;
}
/** "Change how to attend": the care team's WhatsApp (ManageMenu's). */
export function attendText(session) {
  const at = startOf(session);
  return `Hi Koott, I'd like to change how I attend my session with ${whoOf(session)} on ${istDay(at)} at ${istTimeUpper(at)}.`;
}

/**
 * The late step's words, per kind (ClientDashboard's LATE). `within` is
 * withinChangeWindow: outside the window (a package switch or koott-b's NEEDS_TEAM, days
 * away) the "Less than 24 hours to go" label is '' and not shown (H99); the rest stays.
 */
export function lateCopy(kind, { within = true } = {}) {
  const h = CANCEL_WINDOW_HOURS;
  if (kind === 'cancel') {
    return { title: 'Cancel this session?', label: 'No refund', body: `Your session is less than ${h} hours away. As per our refund policy, a cancellation now is not refunded.` };
  }
  if (kind === 'switch') {
    return { title: 'Change therapist', label: within ? `Less than ${h} hours to go` : '', body: `Your session is less than ${h} hours away, so the therapist can't be changed here.` };
  }
  return { title: 'Change date & time', label: within ? `Less than ${h} hours to go` : '', body: `Your session is less than ${h} hours away, so it can't be moved here.` };
}

const REQUEST_LABEL = { cancel: 'Cancellation requested', reschedule: 'Reschedule requested', switch: 'Therapist change requested' };
/** A request with the team, in today's words; '' when there is none. */
export const requestLabel = (s) => (s?.change_request ? REQUEST_LABEL[s.change_request.kind] || 'Request sent'
  : (s?.cancel_request ? 'Cancellation requested' : ''));

/** The cancel row: "View cancellation request" once one exists. */
export const cancelLabel = (s) => (s?.cancel_request || s?.change_request?.kind === 'cancel' ? 'View cancellation request' : 'Cancel this session');

/** Under 24 hours (Figma 7.16): what cannot be done, and why, per kind. */
export function tooLateCopy(kind, session) {
  const first = firstNameOf(session?.psychologist) || 'your therapist';
  const [verb, cant] = {
    cancel: ['cancel', 'be cancelled or refunded'],
    switch: ['change therapist', 'go to someone else'],
  }[kind] || ['move', 'be moved'];
  return {
    title: `It’s too close to ${verb}`,
    body: `Your session is less than ${CANCEL_WINDOW_HOURS} hours away and ${first} has kept the time for you, so it can’t ${cant}.`,
  };
}
