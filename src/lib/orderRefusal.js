/**
 * What a checkout does when create-order refuses (story 12.1, koott-b 5f85f38).
 *
 * POST /payment/create-order answers a refusal as `{ success: false, message, code }`.
 * The screen shows koott-b's `message` and branches on `code`:
 *
 *   PRICE_NOT_SET            the therapist, package or reservation has no server price:
 *                            show the message and a way to chat; never retry ('chat').
 *   ASSESSMENT_NOT_RESERVED  the assessment hold is gone (409), and
 *   ASSESSMENT_NOT_FOUND     the reservation is unknown or not the caller's (404):
 *                            send the client back to pick a time ('pickTime').
 *   THERAPIST_NOT_BOOKABLE   the therapist takes no new bookings (404, story 2.4): show the
 *                            message with the ways on ('notBookable').
 *   PRICE_MISMATCH           the amount sent is not the server's (400): show the
 *                            message, which asks for a refresh ('refresh').
 *
 * `orderRefusal(errorOrAnswer)` takes the ApiError create-order threw (lib/api keeps
 * `code` and the server's `message`) or a `{ success: false }` answer, and returns
 * `{ code, action, message }`, or null for any other failure (the screen keeps its
 * own handling for those).
 */

import { NOT_BOOKABLE_CODE, NOT_BOOKABLE_TEXT } from '@/lib/notBookable';

export const ORDER_REFUSAL_ACTION = {
  PRICE_NOT_SET: 'chat',
  ASSESSMENT_NOT_RESERVED: 'pickTime',
  ASSESSMENT_NOT_FOUND: 'pickTime',
  [NOT_BOOKABLE_CODE]: 'notBookable',
  PRICE_MISMATCH: 'refresh',
};

/** koott-b's own words, used only when an answer carries no message. */
const FALLBACK_MESSAGE = {
  PRICE_NOT_SET: "This session can't be booked online right now. Chat with us to book.",
  ASSESSMENT_NOT_RESERVED: 'This assessment time is no longer held. Please pick a time again.',
  ASSESSMENT_NOT_FOUND: 'This assessment time is no longer held. Please pick a time again.',
  [NOT_BOOKABLE_CODE]: NOT_BOOKABLE_TEXT,
  PRICE_MISMATCH: 'Payment amount does not match selected package/session price. Please refresh and try again.',
};

const codeOf = (x) => {
  if (!x || typeof x !== 'object') return null;
  const code = x.code ?? x.body?.code ?? null;
  return code ? String(code) : null;
};

export function orderRefusal(errorOrAnswer) {
  const code = codeOf(errorOrAnswer);
  if (!code || !Object.hasOwn(ORDER_REFUSAL_ACTION, code)) return null;
  const message = typeof errorOrAnswer?.message === 'string' && errorOrAnswer.message.trim()
    ? errorOrAnswer.message
    : FALLBACK_MESSAGE[code];
  return { code, action: ORDER_REFUSAL_ACTION[code], message };
}

/**
 * Somebody else took the time (story 5.8): koott-b's code SLOT_TAKEN, or `conflict: true`,
 * which create-order sends. An answer with neither is judged by its words, where it is read.
 */
export function isTakenAnswer(errorOrAnswer) {
  if (!errorOrAnswer || typeof errorOrAnswer !== 'object') return false;
  return codeOf(errorOrAnswer) === 'SLOT_TAKEN' || errorOrAnswer.conflict === true || errorOrAnswer.body?.conflict === true;
}

/** The WhatsApp text a refused checkout opens with: LeaveDialog's words. */
export function chatToBookText(name) {
  return name ? `Hi Koott, I need help booking a session with ${name}.` : 'Hi Koott, I need help booking a session.';
}
