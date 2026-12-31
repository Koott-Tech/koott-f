/**
 * The hold strip's clock (story 4.3, requirement 5): how long koott-b still holds the
 * slot, as "9:48", counted to the order's `slotHeldUntil` (koott-b's
 * `slot_expires_at`; it holds a slot SLOT_HOLD_DURATION_MINUTES). Never a fixed
 * number of minutes.
 *
 *   holdLeft(slotHeldUntil, now)   '10:00' … '0:01', then '' (run out, or no hold)
 *
 * The seconds round up, so the strip reads 0:01 in its last second and goes at
 * the instant the hold ends. Instants only: the answer is
 * the same in every time zone. A time with no zone is read as UTC, the zone koott-b
 * stores instants in (Supabase answers with an offset).
 */

const NO_ZONE = /T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/;

/** The instant (ms) the hold ends; NaN for none. */
export function holdEnd(heldUntil) {
  if (!heldUntil) return NaN;
  const text = String(heldUntil);
  return Date.parse(NO_ZONE.test(text) ? `${text}Z` : text);
}

export function holdLeft(heldUntil, now) {
  const until = holdEnd(heldUntil);
  if (!Number.isFinite(until)) return '';
  const left = until - now;
  if (!(left > 0)) return '';
  const seconds = Math.ceil(left / 1000);
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default holdLeft;
