/**
 * How a therapist's next free session is written on a card.
 *
 * The time itself costs nothing extra: /public/psychologists/order already
 * answers with nextAvailableAt per therapist, and both the listing and the home
 * page fetch that order anyway. Asking per card meant seven slot requests of
 * ~500ms each (three Supabase round trips apiece) on every load.
 *
 * Times and days are India's (Asia/Kolkata), whatever the machine's zone: the
 * slots are IST, and "Today" / "Tomorrow" must not move with the server or a CI
 * runner on UTC (they did, story 3.1's AvailabilityLine under TZ=UTC).
 */

import { IST_TIMEZONE } from '@/lib/istCalendarDates';
import { addDays, dayKey } from '@/lib/sessionSlots';

/** "Today, 4:00 PM" · "Tomorrow, 9:30 AM" · "Mon 29 Sep, 9:30 AM" — in `tz` (IST by default), against `now`. */
export function whenLabel(startsAt, tz = IST_TIMEZONE, now = Date.now()) {
  if (!startsAt) return '';
  const zone = tz || IST_TIMEZONE;
  const when = new Date(startsAt);
  if (Number.isNaN(when.getTime())) return '';
  const day = dayKey(when, zone);
  const time = when.toLocaleTimeString('en-US', { timeZone: zone, hour: 'numeric', minute: '2-digit' });
  const today = dayKey(now, zone);
  if (day === today) return `Today, ${time}`;
  if (day === addDays(today, 1)) return `Tomorrow, ${time}`;
  return `${when.toLocaleDateString('en-GB', { timeZone: zone, weekday: 'short', day: 'numeric', month: 'short' })}, ${time}`;
}

/**
 * The next `count` days after today in IST, as the "Pick a time" step draws them:
 * [{ key: '2026-12-09', day: 'Wed', date: 9 }, …].
 */
export function nextIstDays(count = 4, now = Date.now()) {
  const today = dayKey(now, IST_TIMEZONE);
  return Array.from({ length: count }, (_, i) => {
    const key = addDays(today, i + 1);
    const noon = new Date(`${key}T12:00:00+05:30`);
    return {
      key,
      day: noon.toLocaleDateString('en-GB', { timeZone: IST_TIMEZONE, weekday: 'short' }),
      date: Number(key.slice(8, 10)),
    };
  });
}
