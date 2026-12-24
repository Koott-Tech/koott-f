/**
 * How the Refunds list and Refund details read a refund (story 3.9). Moved from
 * sessions2/Refunds2.jsx with the same rules (refundState, not refunds.js: Refunds.jsx sits beside it on a case-blind disk); the payment method and paid-at are
 * 3.14's (`payment_method`, `paid_at` on /clients/refunds).
 *
 * Times and days are India's (IST), as on the other account screens.
 */

import { addWorkingDaysIST, dayOf, paidStampOf } from '@/lib/format';
import { IST } from '@/lib/sessionClock';
import { REFUND_ACCOUNT_FALLBACK, REFUND_USUAL_DAYS } from '@/lib/policy';
import { isCancelled } from './shared';

/** The statuses koott-b uses for a refund that is still on its way. */
export const OPEN = ['requested', 'pending', 'approved', 'processing', 'initiated'];

/** Working days from when the refund was raised to its estimate (an estimate, not a promise). */
export const ESTIMATE_WORKING_DAYS = 7;

export const isDone = (r) => String(r?.status || '').toLowerCase() === 'refunded' || !!r?.refunded_at;
/** Razorpay could not finish it. Staff still have to settle it, so it is open, but no day can be named. */
export const isFailed = (r) => !isDone(r) && String(r?.status || '').toLowerCase() === 'failed';
/** On its way to the client: only then may a screen say when the money comes. */
export const isComing = (r) => OPEN.includes(String(r?.status || '').toLowerCase());
export const isOpen = (r) => isComing(r) || isFailed(r);
/** What a client reads of a refund that is neither back nor on its way. */
export const NOT_COMING = 'We will write to you about this refund.';
export const amountOf = (r) => r?.amount_refunded ?? r?.amount_suggested ?? r?.amount_paid;

/** 'done' | 'open' | 'closed': which mark and group a refund takes. */
export function stateOf(r) {
  if (isDone(r)) return 'done';
  if (isOpen(r)) return 'open';
  return 'closed';
}

/**
 * A refund, open or paid back, of a session that has no price of its own: a later session of a
 * pack, which was paid whole with its first session (story 5.8). "Session fee ₹0" and "Total
 * paid ₹0" are left out beside it. koott-b's refunds do not say whether the session came from a
 * pack, but money back on a session at ₹0 is never a free session.
 */
export const refundedWithoutPrice = (session, refund) => !Number(session?.price) && !Number(session?.amount)
  && (isOpen(refund) || isDone(refund)) && Number(amountOf(refund)) > 0;

/** The estimate: 7 working days after the refund was raised, on India's calendar. */
export const expectedBy = (r) => addWorkingDaysIST(r?.created_at, ESTIMATE_WORKING_DAYS);

/** The line under a card's rule: "Credited on …", "Expected by …", or what happens next. */
export function footOf(r) {
  if (isDone(r)) return `Credited on ${dayOf(r.refunded_at || r.updated_at, IST)}`;
  const due = isComing(r) ? expectedBy(r) : null;
  return due ? `Expected by ${dayOf(due.toISOString(), IST)}` : NOT_COMING;
}

/**
 * The payment method in words (Decision Q16, 2026-12-13): a small label map of
 * Razorpay's words; anything else (emi, cash, null) has none and the screens say
 * "the account you paid from". `inline` sits in a sentence ("your card account"),
 * `label` stands alone after "Paid on … ·".
 */
const METHODS = {
  upi: { inline: 'UPI', label: 'UPI' },
  card: { inline: 'card', label: 'Card' },
  netbanking: { inline: 'net banking', label: 'Net banking' },
  wallet: { inline: 'wallet', label: 'Wallet' },
};
export const methodOf = (r) => METHODS[String(r?.payment_method || '').trim().toLowerCase()] || null;

/** "your UPI account", or "the account you paid from". */
export function accountOf(r) {
  const m = methodOf(r);
  return m ? `your ${m.inline} account` : REFUND_ACCOUNT_FALLBACK;
}

/** "To your UPI account", or "To the account you paid from" (today's words). */
export function toAccountOf(r) {
  const m = methodOf(r);
  return m ? `To your ${m.inline} account` : `To ${REFUND_ACCOUNT_FALLBACK}`;
}

/** "18 Nov 2026, 9:15 AM · UPI"; the time alone with no known method; '' with no paid-at. */
export function paidOnOf(r) {
  const at = paidStampOf(r?.paid_at, IST);
  if (!at) return '';
  const m = methodOf(r);
  return m ? `${at} · ${m.label}` : at;
}

/** The session was not cancelled: it is still booked, or it took place. Then no word says that it was. */
export const stillStands = (session) => Boolean(session?.status) && !isCancelled(session);

/**
 * The timeline: cancelled, Koott started the refund, money back. Done steps and when
 * each happened, as before; the last step says "Usually 5 to 7 working days" until
 * the money is back; a refund that failed or was closed says no days.
 */
export function stepsOf(r) {
  const done = isDone(r);
  return [
    ...(stillStands(r?.session) ? [] : [{ title: 'Session cancelled', when: r?.created_at, done: true }]),
    { title: 'Koott started your refund', when: r?.decided_at || r?.updated_at, done: !!(r?.decided_at || done) },
    { title: 'Money back in your account', when: r?.refunded_at, done, note: isComing(r) && !done ? REFUND_USUAL_DAYS : null },
  ];
}
