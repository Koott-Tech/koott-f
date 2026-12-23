/**
 * What koott-b answers to a password reset, in words the form can show (story 5.10).
 *
 * koott-b's `error` is a code (text) or, for a password it refuses, a list of reasons;
 * `message` alone then says only that something is wrong. No text that contains the
 * token or the password is ever shown, whoever wrote it.
 */

import { authApi } from '@/lib/api/client';

export const RESET_WORDS = {
  done: 'Password reset successfully! You can now log in.',
  failed: 'Failed to reset password. Please try again.',
  tooMany: 'Too many requests just now. Wait a minute and try again.',
  badLink: 'This link is not valid or has expired. Use “Forgot password?” to get a new code.',
  unsure: 'We got no answer, so your new password may already be saved. Try signing in with it, or press Reset Password again.',
  orLink: 'If the email has a link, use that.',
  openAgain: 'Please open the link in your email again.',
  signInFirst: 'Your new password may already be saved. Try signing in with it first.',
};

/**
 * Does nobody know whether it was done? No answer came (status 0), or a server between the
 * site and koott-b gave one (502 to 504). A refusal of koott-b's own always has a code and a
 * message: its 503 when many people sign in at once is an answer, and nothing was changed.
 */
export function isNoAnswer(status, body) {
  if (!status) return true;
  const own = body?.success === false && [body.code, body.message].every((x) => typeof x === 'string' && x.trim());
  return status >= 502 && status <= 504 && !own;
}

/** RESET_LINK_INVALID, otp_expired: for the program, not for reading. */
const CODE = /^([A-Z0-9]+|[A-Za-z0-9]+(_[A-Za-z0-9]+)+)$/;

/** { message, reasons, code } of a refusal's body; message '' when there is none to show. */
export function readRefusal(body, secrets = []) {
  const kept = secrets.filter(Boolean).map((s) => String(s).toLowerCase());
  const show = (text) => {
    const words = typeof text === 'string' ? text.trim() : '';
    return CODE.test(words) || kept.some((s) => words.toLowerCase().includes(s)) ? '' : words;
  };
  const error = body?.error;
  // lib/api makes a message out of `error` when koott-b sent none; a list is no sentence.
  const message = Array.isArray(error) && body.message === String(error) ? '' : show(body?.message);
  const errorText = typeof error === 'string' ? error : '';
  return {
    // koott-b sends its general code (BAD_REQUEST) beside the one in `error`, which says more.
    code: CODE.test(errorText) ? errorText : String(body?.code || ''),
    message: message || show(errorText),
    reasons: Array.isArray(error) ? error.map(show).filter(Boolean) : [],
  };
}

/**
 * Set a new password with the token of the email's link. Never throws and never logs:
 *   { outcome: 'done' }
 *   { outcome: 'bad-link', message }           the link is used, too old or wrong
 *   { outcome: 'unsure', message }             no answer: the password may be stored
 *   { outcome: 'refused', message, reasons }   the link still works, try again
 */
export async function resetByLink(token, newPassword) {
  let status = 0;
  let body = null;
  let ok = false;
  try {
    const res = await authApi.resetPasswordByLink(token, newPassword);
    status = res.status;
    ok = res.ok;
    body = await res.json();
  } catch { /* no answer, or one that is not koott-b's: `body` stays null */ }

  if (ok && body && body.success !== false) return { outcome: 'done' };
  const readable = Boolean(body) || (status >= 400 && status < 500);
  if (!readable || isNoAnswer(status, body)) return { outcome: 'unsure', message: RESET_WORDS.unsure };

  const { code, message, reasons } = readRefusal(body, [token, newPassword]);
  if (code === 'RESET_LINK_INVALID') return { outcome: 'bad-link', message: message || RESET_WORDS.badLink };
  return { outcome: 'refused', message: message || (status === 429 ? RESET_WORDS.tooMany : RESET_WORDS.failed), reasons };
}
