/**
 * What the profile knows of the visitor's own sessions with this therapist (31 Dec,
 * Figma 10905:8919 "Returning client") and of a therapist with no free time
 * (10905:9208 "Fully booked"). Pure, so each rule is unit-tested.
 */

import { dayOf } from '@/lib/format';
import { IST } from '@/lib/sessionSlots';
import { boundTherapistId, planExpired, planLeft, planTotal } from '@/lib/planPurchases';

/** Its end: a therapist pack's `valid_until`, or a plan's `expires_at`. */
const endOf = (row) => {
  const at = Date.parse(row?.valid_until || row?.expires_at || '');
  return Number.isFinite(at) ? at : null;
};

/**
 * The pack or plan to book the next session from: with this therapist, a session left to
 * book, not an ended plan (koott-b still books a pack past its date, so that one shows no
 * date). With several, the one that ends first. null when there is none.
 * → { id, left, total, sessionNo, useBy }
 */
export function packWith(rows, therapistId, now = Date.now()) {
  if (!therapistId) return null;
  const row = (Array.isArray(rows) ? rows : [])
    .filter((r) => r && String(boundTherapistId(r)) === String(therapistId) && planLeft(r) > 0 && !planExpired(r, now))
    .sort((a, b) => (endOf(a) ?? Infinity) - (endOf(b) ?? Infinity) || 0)[0];
  if (!row) return null;
  const left = planLeft(row);
  const total = Math.max(planTotal(row), left);
  const end = endOf(row);
  return {
    id: row.id,
    left,
    total,
    // koott-b's own number first, as Book counts it (booking/usePayment): it knows of cancelled sessions.
    sessionNo: Number(row.next_session_number) || Math.min(total - left + 1, total),
    useBy: end !== null && end >= now ? dayOf(new Date(end).toISOString(), IST) : '',
  };
}

/**
 * Fully booked: koott-b's order was read and names no free time for the therapist (it looks
 * three weeks ahead), and the days read here have none either. A failed read is not "full"
 * (koott-b's order says null for a therapist whose times it could not read, too).
 */
export const isFullyBooked = ({ orderRead = false, nextAt = null, slotMap = null } = {}) => (
  orderRead && !nextAt && slotMap !== null && Object.values(slotMap).every((list) => !list?.length)
);

/** What the WhatsApp message to the care team says. */
export const tellMeText = (name) => `Hi, please tell me when ${name} has a free time for a session.`;
