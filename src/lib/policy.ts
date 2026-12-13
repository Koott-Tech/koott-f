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

/** "Cancel up to 24 hours before for a full refund." */
export const CANCEL_REFUND_LINE = `Cancel up to ${CANCEL_WINDOW_HOURS} hours before for a full refund.`;

/** "Unused sessions in your pack stay valid for 90 days." — the days come from the package. */
export const packValidityLine = (days: number): string => `Unused sessions in your pack stay valid for ${days} days.`;
