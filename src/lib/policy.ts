/**
 * The cancellation and refund rule in the words every page uses (story 1.2,
 * EX-7, UX-03). The Home FAQ, the pricing fine print and the cancel sheet show
 * these sentences; a test greps src/ for any other copy of them, and for the
 * old two-day rule.
 */

/** Hours before a session a client can still cancel or move it on their own. */
export const CANCEL_WINDOW_HOURS = 24;

/** "Free cancellation up to 24 hours before." */
export const CANCELLATION_RULE = `Free cancellation up to ${CANCEL_WINDOW_HOURS} hours before.`;

/** "If money left your account, it comes back in 5–7 working days." */
export const REFUND_RULE = 'If money left your account, it comes back in 5–7 working days.';

export const POLICY = { cancellation: CANCELLATION_RULE, refund: REFUND_RULE, cancelWindowHours: CANCEL_WINDOW_HOURS } as const;

/*
 * Booking's "Good to know" (story 3.3, requirement 11; Figma 7858:85934). Figma's
 * words, with the hour count from CANCEL_WINDOW_HOURS (B3: a client can move or
 * cancel on their own only 24 hours or more ahead, koott-b utils/clientRequests.js;
 * Figma's "12 hours" is not used).
 */

/** "Reschedule free up to 24 hours before your session." */
export const RESCHEDULE_LINE = `Reschedule free up to ${CANCEL_WINDOW_HOURS} hours before your session.`;

/**
 * Review and pay's note over Pay (31 Dec design, Figma 10902:9243), for a session that starts
 * inside the window: "Today's sessions can't be moved or refunded", and in the window but not
 * today, the same rule with its hours.
 */
export const lateSessionLine = (today: boolean): string => (today
  ? 'Today’s sessions can’t be moved or refunded'
  : `Sessions within ${CANCEL_WINDOW_HOURS} hours can’t be moved or refunded`);

/** "Cancel up to 24 hours before for a full refund." */
export const CANCEL_REFUND_LINE = `Cancel up to ${CANCEL_WINDOW_HOURS} hours before for a full refund.`;

/*
 * One session of a pack (story 5.8). Staff check the cancellation, and Razorpay is then called by
 * itself: the words say "verified" and "automatically", name no day, and never say that staff
 * decide (the user's answers of 24 December 2026). koott-b's emails use the same sentence. Ours,
 * not Figma's: they are in the go-live copy review.
 */

/** When the cancel sheet asks to confirm, after "It is cancelled now." */
export const PACK_REFUND_RULE = 'Once your cancellation is verified, your refund is made automatically.';

/** The same places, when the money did not come through Razorpay: staff send it by hand. */
export const BY_HAND_REFUND_RULE = "Once your cancellation is verified, we'll refund you.";

const FREE_CANCELLATION = `Free cancellation up to ${CANCEL_WINDOW_HOURS} hours before your session.`;

/** Booking a pack, in place of CANCEL_REFUND_LINE, and the cancel sheet. The user approved it word for word. */
export const PACK_CANCEL_LINE = `${FREE_CANCELLATION} ${PACK_REFUND_RULE}`;

export const BY_HAND_CANCEL_LINE = `${FREE_CANCELLATION} ${BY_HAND_REFUND_RULE}`;

/** Booking a session of a plan bought on Pricing: it goes back to the plan, nothing is refunded. */
export const PLAN_CANCEL_LINE = `Cancel a session up to ${CANCEL_WINDOW_HOURS} hours before.`;

/** The cancel sheet for such a session, after "It is cancelled at once, and" or "… now, and". */
export const PLAN_SESSION_RULE = 'it goes back to your plan.';
export const PACKAGE_SESSION_RULE = 'it goes back to your package.';

/** "Unused sessions in your pack stay valid for 90 days." — the days come from the package. */
export const packValidityLine = (days: number): string => `Unused sessions in your pack stay valid for ${days} days.`;

/*
 * Refunds and Refund details (story 3.9; Figma 8063:4596, 10098:11665, 10098:11767).
 * Figma's words (X3), on the go-live copy review beside REFUND_RULE: the screens say
 * "5 to 7 working days" in words, the rule says "5–7". `account` is where the money
 * goes: "your UPI account", or REFUND_ACCOUNT_FALLBACK when the method is not known (A4).
 */

/** "the account you paid from" — when the payment method is missing or not in the label map. */
export const REFUND_ACCOUNT_FALLBACK = 'the account you paid from';

/** "Usually 5 to 7 working days" — the timeline's last step until the money is back. */
export const REFUND_USUAL_DAYS = 'Usually 5 to 7 working days';

/** "₹999 will reach your UPI account in 5 to 7 working days." */
export const refundOnItsWayLine = (amount: string, account: string): string => `${amount} will reach ${account} in 5 to 7 working days.`;

/** "₹1,200 was sent back to your UPI account on 03 Dec 2026." */
export const refundSentLine = (amount: string, account: string, day: string): string => `${amount} was sent back to ${account} on ${day}.`;

/** A cancelled event's refund line (story 6.3; Figma "Event detail" states 10359:8100). */
export const EVENT_CANCELLED_REFUND_LINE = 'If you paid, your refund follows our refund policy.';
