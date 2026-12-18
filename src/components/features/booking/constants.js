/**
 * Booking's words and ids (story 3.3). Step numbers are ids, not the order:
 * Koott 2.0 ("Booking Flow", 7858:85648) runs type (0) → plan (2) → slot (1) →
 * session mode (modeOpen, over step 1) → Booking for (3) → review (4).
 * Package bookings: slot (1) → review (4).
 */

import { packageKind } from '@/lib/sessionSlots';

export const STEPS = ['type', 'when', 'plan', 'about', 'review'];
// Analytics step ids (koott-backend/analytics/registry.js BOOKING_STEPS); 'phone' is the
// number check before step 0. Booking for keeps the About step's 'about' (requirement 9).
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

/* The kinds of session, in Figma's sentence case (7858:85701). "Others" has no length
   and no plans of its own, so it opens a conversation with the care team. */
export const THERAPY_TYPES = [['individual', 'Individual therapy'], ['couple', 'Couple therapy'], ['others', 'Others']];
export const PSYCHIATRY_TYPES = [['psychiatry_15', '15-min consultation'], ['psychiatry_30', '30-min consultation']];
/** Each kind's 64 px tile (public/design/booking3, Figma 7858:85701). */
export const KIND_ART = {
  individual: 'kind-individual.svg', couple: 'kind-couple.svg', others: 'kind-others.svg',
  psychiatry_15: 'kind-individual.svg', psychiatry_30: 'kind-individual.svg',
};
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
