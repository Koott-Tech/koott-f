/**
 * Booking's words and ids (story 3.3). Step numbers are ids, as they always were. Since
 * the 31 Dec design (Figma 10901:6990) they are also the order: kind (0) → time (1) →
 * plan (2) → the number, only for someone not signed in → review (4). Step 3 (Booking
 * for) is no longer a step. Package bookings: time (1) → review (4).
 */

import { sessionLength } from '@/lib/sessionLengths';
import { packageKind } from '@/lib/sessionSlots';

export const STEPS = ['type', 'when', 'plan', 'about', 'review'];
// Analytics step ids (koott-backend/analytics/registry.js BOOKING_STEPS); 'phone' is the
// number check after the plan. 'about' keeps its place, so every number means what it did.
export const STEP_EVENT = ['type', 'time', 'plan', 'about', 'review'];

/** package_type -> { kind, sessions } (lib/sessionSlots packageKind) */
export const readType = (p) => packageKind(p);
/**
 * The funnel's item kinds (koott-b analytics/registry.js ITEM_KIND; story 8.2 adds
 * `plan`, a Pricing plan bought on its own or a session booked from one).
 */
export const ITEM_KIND = Object.freeze({ session: 'session', package: 'package', plan: 'plan' });
/** A session booked from a Pricing plan already bought counts as a package booking (as 4.2 sends it). */
export const itemKindOf = (p) => {
  if (p?.fromPlan) return ITEM_KIND.package;
  return p && readType(p).sessions > 1 ? ITEM_KIND.package : ITEM_KIND.session;
};

// A stored number worth using (sign-up leaves a bare "+91" when none was given).
export const usablePhone = (p) => (String(p || '').replace(/\D/g, '').length >= 8 ? String(p).trim() : '');

/* The kinds of session (Figma 10901:6990): { id, title, text, art } with the picture in
   public/design/objects. A psychiatrist has one, so its screen is skipped; the 15 and 30
   minute consultations are plans, and times are first offered for the shorter one. */
export const THERAPY_KINDS = [
  { id: 'individual', title: 'Individual', text: 'Just you', art: 'individual' },
  { id: 'couple', title: 'Couple', text: 'You and your partner', art: 'couple' },
];
export const PSYCHIATRY_KINDS = [
  { id: 'psychiatry_15', title: 'Psychiatry', text: 'Medical care, with a psychiatrist', art: 'psychiatry' },
];
export const isPsychiatryKind = (kind) => String(kind || '').startsWith('psychiatry_');
/** Whether a plan is offered under a kind (both consultation lengths under Psychiatry). */
export const planFitsKind = (p, kind) => {
  const own = readType(p).kind;
  return own === kind || (isPsychiatryKind(kind) && isPsychiatryKind(own));
};

const childType = (p) => (/^cs_/.test(p?.package_type || '') ? p.package_type : null);
/**
 * What one session of a plan costs when bought on its own: the therapist's single session of
 * the same kind (and, for a child specialist, the same length). 0 when none is sold.
 */
export function singlePriceFor(p, packages, therapist) {
  const { kind } = readType(p);
  const length = (x) => sessionLength({ package_type: childType(x) || kind }).type;
  const single = (packages || []).find((x) => readType(x).sessions === 1 && readType(x).kind === kind
    && Boolean(childType(x)) === Boolean(childType(p)) && length(x) === length(p));
  if (single) return Number(single.price) || 0;
  return kind === 'individual' && !childType(p) ? Number(therapist?.individual_session_price || therapist?.price) || 0 : 0;
}
/** The kind as Review's plan row and the draft name it (Figma 7858:85934: "Individual Therapy"). */
export const TYPE_TITLE = {
  individual: 'Individual Therapy', couple: 'Couple Therapy',
  psychiatry_15: '15-min consultation', psychiatry_30: '30-min consultation',
};
/** The kind in the draft and the Razorpay description (as today). */
export const TYPE_LABEL = {
  individual: 'Individual therapy', couple: 'Couple therapy',
  psychiatry_15: 'Psychiatry consultation', psychiatry_30: 'Psychiatry consultation',
};

/* Figma "6 · Session mode" (7858:85858), in its order. */
export const PLACES = [['online', 'Online'], ['in_person', 'In-person']];
export const PLACE_LABEL = { online: 'Online', in_person: 'In-person' };
export const MODES = [['audio', 'Audio call'], ['video', 'Video call'], ['chat', 'Chat']];
export const MODE_LABEL = { audio: 'Audio call', video: 'Video call', chat: 'Chat' };

/* Booking for someone else (B4): who they are to the client. koott-b takes free text
   (1–40 characters, utils/bookingFor.js); the choices are koott-f's copy. */
export const RELATIONSHIPS = ['Partner', 'Spouse', 'Parent', 'Child', 'Sibling', 'Relative', 'Friend', 'Other'];
export const EMPTY_SOMEONE = { name: '', relationship: '', age: '' };

/** What is missing in the Someone-else fields, or '' (koott-b's own limits). */
export function someoneProblem(v) {
  const name = String(v?.name || '').trim();
  if (name.length < 1 || [...name].length > 80) return 'Please enter their name.';
  const rel = String(v?.relationship || '').trim();
  if (rel.length < 1 || rel.length > 40) return 'Please choose how they are related to you.';
  if (!/^\s*\d{1,3}\s*$/.test(String(v?.age ?? '')) || Number(v.age) > 120) return 'Please enter their age (0 to 120).';
  return '';
}

/** D4.2 (B3): someoneProblem's rules per field (theirName | relationship | theirAge),
    for errors under each field; null when the field is fine. */
export function someoneFieldErrors(v) {
  const name = String(v?.name || '').trim();
  const rel = String(v?.relationship || '').trim();
  return {
    theirName: name.length < 1 || [...name].length > 80 ? 'Please enter their name.' : null,
    relationship: rel.length < 1 || rel.length > 40 ? 'Please choose how they are related to you.' : null,
    theirAge: !/^\s*\d{1,3}\s*$/.test(String(v?.age ?? '')) || Number(v.age) > 120 ? 'Please enter their age (0 to 120).' : null,
  };
}

/** The order body's bookingFor (3.14's shape), or undefined for Myself. */
export const bookingForBody = (who, someone) => (who === 'someone'
  ? { name: someone.name.trim(), relationship: someone.relationship.trim(), age: Number(someone.age) }
  : undefined);

export const PAY_STAGE_TEXT = {
  order: 'Holding your slot…',
  opening: 'Opening secure payment…',
  confirming: 'Payment received — confirming your booking…',
};

/** The day cards' header band (Figma 7858:85753). */
export const DOW = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];
