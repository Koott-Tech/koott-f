/**
 * "· Next slot today" on Home's closing call to action (story 3.1, UX-04): said only
 * when it is true.
 *
 * The page already has the card order (lib/therapistOrder: `order.nextAt`, each
 * therapist's next free start), so no request is added. The line claims a slot today
 * when the earliest start still ahead among the listed therapists falls on today's
 * date in the visitor's time zone. A start already gone (an order older than its
 * minute) is not a slot. No order, no start, or none today: no claim.
 */

import { dayKey } from '@/lib/sessionSlots';

/**
 * @param {{ nextAt?: Map<string, string | null> } | null} order  orderFromList()'s result
 * @param {Array<string | number>} ids  the listed therapists
 * @param {{ now?: Date, tz: string }} at  the visitor's clock and zone
 * @returns {boolean}
 */
export function nextSlotToday(order, ids, { now = new Date(), tz } = {}) {
  if (!order?.nextAt || !Array.isArray(ids) || !tz) return false;
  const t = now.getTime();
  let earliest = null;
  for (const id of ids) {
    const iso = order.nextAt.get(String(id));
    const at = iso ? new Date(iso).getTime() : NaN;
    if (Number.isNaN(at) || at < t) continue;
    if (earliest === null || at < earliest) earliest = at;
  }
  if (earliest === null) return false;
  return dayKey(earliest, tz) === dayKey(t, tz);
}

/** The call to action's small line. */
export const ctaNote = (slotToday) => (slotToday ? 'From ₹749 per session · Next slot today' : 'From ₹749 per session');
