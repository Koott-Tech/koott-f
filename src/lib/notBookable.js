/**
 * Booking with a therapist who takes no bookings (story 2.4), in koott-b's own words
 * (utils/bookableTherapist.js), for when the page knows before koott-b is asked. The card's
 * `bookable` says whether a new session can be paid for; `can_use_paid`, on a client's own
 * therapist only, whether sessions already paid for can still be booked. Without it (the
 * public card) the two are the same: a shown therapist who is not bookable is switched off.
 */
export const NOT_BOOKABLE_CODE = 'THERAPIST_NOT_BOOKABLE';
export const NO_LONGER_CODE = 'THERAPIST_NO_LONGER_AVAILABLE';

/** How a card or profile says it (the therapist's page, "Not taking new bookings"). */
export const NOT_TAKING = 'Not taking new bookings';

export const NOT_BOOKABLE_TEXT = 'This therapist is not taking bookings right now. Please choose another therapist, or talk to our team.';
export const NO_LONGER_TEXT = 'Your therapist is no longer taking sessions. Please contact our team to move your remaining sessions to another therapist.';

/** Missing means bookable (an older koott-b). */
export const isBookable = (t) => t?.bookable !== false;
export const canUsePaid = (t) => t?.can_use_paid ?? isBookable(t);

/** Why this booking cannot be made, or null: { text, paid } (`paid`: from a package already held). */
export function bookingRefusal(therapist, paid) {
  if (!therapist) return null;
  if (paid) return canUsePaid(therapist) ? null : { text: NO_LONGER_TEXT, paid: true };
  return isBookable(therapist) ? null : { text: NOT_BOOKABLE_TEXT, paid: false };
}
