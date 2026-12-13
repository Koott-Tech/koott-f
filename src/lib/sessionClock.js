/**
 * When a session is, as the account screens say it (story 3.6; decision A1).
 *
 * Sessions are booked and held in India time, so IST comes first, for everyone:
 *   "Thu 10 Dec, 6:00 PM" IST                          a client in India (or any +5:30 zone)
 *   "Thu 10 Dec, 6:00 PM" IST · or "12:30 PM" GMT      a client whose own zone is another
 * The second clock is today's rule for when one shows (the client's zone is not
 * +5:30 at that moment), only now it comes second. Today / Tomorrow are India's
 * days, whatever the machine's zone.
 *
 * `clientTimeZone` is the browser's zone, so this runs after hydration only
 * (the account screens render it once their data is in).
 */

import { nearWhen, offsetOf, timeIn, whenOf, zoneLabel } from './format';

export const IST = 'Asia/Kolkata';
const IST_OFFSET = 330;

/**
 * { ist: 'Thu 10 Dec, 6:00 PM', zone: 'IST', other: { time: '12:30 PM', zone: 'GMT' } | null }
 * or null with no start.
 */
export function sessionClock(at, clientTimeZone) {
  if (!at) return null;
  const tz = clientTimeZone || IST;
  const abroad = offsetOf(tz, at) !== IST_OFFSET;
  return {
    ist: nearWhen(at, IST),
    zone: 'IST',
    other: abroad ? { time: timeIn(at, tz), zone: zoneLabel(tz, at) } : null,
  };
}

/** The compact card's line, in India time: "Thu 17 Dec · 6:00 PM". */
export const sessionDay = (at) => (at ? whenOf(at, IST) : '');
