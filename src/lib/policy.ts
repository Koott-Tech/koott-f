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
