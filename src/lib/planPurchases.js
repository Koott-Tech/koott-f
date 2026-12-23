/**
 * Plans bought on Pricing (story 8.2), as GET /api/clients/packages answers them
 * (koott-b 8.2-B, f961a98): a client package with `plan_id`, `plan_name`,
 * `expires_at` (an instant), `plan_therapist_types` (empty = any therapist),
 * `psychologist_id` / `psychologist` (null until the first booking binds it) and
 * `total_sessions` / `remaining_sessions_for_booking`. Therapist packages carry
 * none of the plan keys, and one copied from the old system no `psychologist_id` either
 * (cf1db68): its therapist is `psychologist`, whose `slug` is the stored address or null.
 *
 * Nothing here decides whether a session may be booked: koott-b checks every
 * rule again (PLAN_EXPIRED, PLAN_USED_UP, PLAN_NOT_FOR_THERAPIST, NOT_YOUR_PLAN)
 * and its refusal message is what the client sees. These helpers only choose
 * what to offer and how a row reads.
 */

import { dayOf } from '@/lib/format';
import { IST } from '@/lib/sessionSlots';
import { therapistSlug } from '@/lib/therapistSlug';

/** A plan purchase (not a therapist package). */
export const isPlanPurchase = (row) => Boolean(row && row.plan_id);

/** How many sessions are still free to book from it. */
export const planLeft = (row) => Math.max(Number(row?.remaining_sessions_for_booking) || 0, 0);

/** How many sessions it holds. */
export const planTotal = (row) => Math.max(Number(row?.total_sessions) || 0, 0);

/** Its end as a time (ms), or null when koott-b sent none. */
const endOf = (row) => {
  const t = row?.expires_at ? new Date(row.expires_at).getTime() : NaN;
  return Number.isFinite(t) ? t : null;
};

/** Ended: its end is before now (koott-b: a time exactly at the end may still be booked). */
export const planExpired = (row, now = Date.now()) => {
  const end = endOf(row);
  return end !== null && end < now;
};

/** 'expired' | 'used' (no session left to book) | 'active' */
export function planState(row, now = Date.now()) {
  if (planExpired(row, now)) return 'expired';
  if (planLeft(row) <= 0) return 'used';
  return 'active';
}

/** The therapist it is bound to (its first booking), or null. */
export const boundTherapistId = (row) => row?.psychologist_id || row?.psychologist?.id || null;

/**
 * Whether koott-b would take this plan for this therapist: bound to them, or
 * unbound and its types empty or holding the therapist's type
 * (`specialist_category`, the tag `plans.therapist_types` holds).
 */
export function planCoversTherapist(row, therapist) {
  if (!therapist?.id) return false;
  const bound = boundTherapistId(row);
  if (bound) return String(bound) === String(therapist.id);
  const types = Array.isArray(row?.plan_therapist_types) ? row.plan_therapist_types : [];
  return types.length === 0 || types.includes(therapist.specialist_category);
}

/** The plans a signed-in client may book a session from on this therapist's Book. */
export function planOffersFor(rows, therapist, now = Date.now()) {
  return (Array.isArray(rows) ? rows : [])
    .filter(isPlanPurchase)
    .filter((row) => planState(row, now) === 'active' && planCoversTherapist(row, therapist));
}

/** "Care Pack · 2 left" (the plan step's option). */
export const planOfferLabel = (row) => `${row?.plan_name || 'Your plan'} · ${planLeft(row)} left`;

/** "2 of 3 sessions left" (the account row). */
export const planSessionsLine = (row) => `${planLeft(row)} of ${planTotal(row)} sessions left`;

/** "Valid until 06 Feb 2027": the end's day in India, or '' with no end. */
export const planValidLine = (row) => (endOf(row) === null ? '' : `Valid until ${dayOf(row.expires_at, IST)}`);

/**
 * Where "Book a session" goes for a plan, or a therapist package (bound from the start): the bound therapist's Book with the
 * plan already chosen (4.2's package path), else the therapist list.
 */
export function planBookHref(row) {
  const t = row?.psychologist;
  if (boundTherapistId(row) && t?.first_name) {
    // The stored address first: it names one person, where a name may fit two.
    const slug = t.slug ? String(t.slug).toLowerCase() : therapistSlug(t);
    if (slug) return `/book/${slug}?package=${encodeURIComponent(row.id)}`;
  }
  return '/book-malayali-psychologists';
}

/**
 * The plan as the booking flow's chosen "plan": one individual 50-minute session,
 * nothing to pay (story 8.2's Assumed line: a plan session is an individual session).
 */
export const planAsBookingPlan = (row) => ({
  id: row.id,
  name: row.plan_name || '',
  price: 0,
  package_type: 'individual',
  session_count: 1,
  fromPlan: true,
});
