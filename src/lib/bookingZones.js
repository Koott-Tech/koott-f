/**
 * The time zones Booking can show its times in (story 3.3, requirement 8; B5).
 *
 * One list, IST first and the default for every visitor wherever they are. It
 * starts from the PhoneField countries the user confirmed for 1.4, with one
 * entry per USA/Canada region (Q12). GO-LIVE CHECK: the real list is confirmed
 * at go-live (golive/design-update-golive-checks.md › Booking › time-zone list).
 *
 * A zone only changes what is shown (the day strip, the times, Review's Time
 * cell). What is booked is always the IST date and time koott-b sent with the
 * slot (lib/sessionSlots fetchSlots keeps them as `date` and `time`), so the
 * database and the dashboards stay in IST: `istBookingValues` is the one place
 * the order body reads them from.
 *
 *   BOOKING_ZONES         [{ id, tz, name, short, abbr }] — `abbr` is the clock's own name ("GST")
 *   DEFAULT_ZONE_ID       'IST'
 *   zoneById(id)          the zone, or IST for an unknown id
 *   zoneOffset(tz, at)    "GMT+5:30" for that zone at that moment
 *   istBookingValues(s)   { scheduledDate, scheduledTime } — the IST values of a slot
 */

import { IST } from './sessionSlots';

export const BOOKING_ZONES = Object.freeze([
  { id: 'IST', tz: IST, name: 'India', short: 'IST', abbr: 'IST' },
  { id: 'UAE', tz: 'Asia/Dubai', name: 'UAE', short: 'UAE', abbr: 'GST' },
  { id: 'KSA', tz: 'Asia/Riyadh', name: 'Saudi Arabia', short: 'KSA', abbr: 'AST' },
  { id: 'QAT', tz: 'Asia/Qatar', name: 'Qatar', short: 'QAT', abbr: 'AST' },
  { id: 'KWT', tz: 'Asia/Kuwait', name: 'Kuwait', short: 'KWT', abbr: 'AST' },
  { id: 'OMN', tz: 'Asia/Muscat', name: 'Oman', short: 'OMN', abbr: 'GST' },
  { id: 'BHR', tz: 'Asia/Bahrain', name: 'Bahrain', short: 'BHR', abbr: 'AST' },
  { id: 'UK', tz: 'Europe/London', name: 'United Kingdom', short: 'UK', abbr: 'UK' },
  { id: 'ET', tz: 'America/New_York', name: 'USA / Canada · Eastern', short: 'ET', abbr: 'ET' },
  { id: 'CT', tz: 'America/Chicago', name: 'USA / Canada · Central', short: 'CT', abbr: 'CT' },
  { id: 'MT', tz: 'America/Denver', name: 'USA / Canada · Mountain', short: 'MT', abbr: 'MT' },
  { id: 'PT', tz: 'America/Los_Angeles', name: 'USA / Canada · Pacific', short: 'PT', abbr: 'PT' },
]);

export const DEFAULT_ZONE_ID = 'IST';

/** The zone with this id; IST for anything else (an old draft, a typo). */
export function zoneById(id) {
  return BOOKING_ZONES.find((z) => z.id === id) || BOOKING_ZONES[0];
}

/** "GMT+5:30", "GMT-8", "GMT" — the zone's offset at `at` (summer time included). */
export function zoneOffset(tz, at = new Date()) {
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' })
      .formatToParts(at)
      .find((p) => p.type === 'timeZoneName');
    return part?.value || '';
  } catch (_) {
    return '';
  }
}

/**
 * The values an order books a slot with: the IST date and time koott-b sent,
 * whatever zone the client was shown it in.
 */
export function istBookingValues(slot) {
  return { scheduledDate: slot?.date ?? null, scheduledTime: slot?.time ?? null };
}
