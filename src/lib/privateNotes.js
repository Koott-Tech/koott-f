/**
 * A therapist's private notes on the therapist screens (story 11.1, SB-16).
 *
 * koott-b no longer sends private notes with a session: a session row says only
 * `has_private_notes`. The notes come from
 * GET /psychologists/sessions/:id/private-notes, which answers only after the
 * notes password was checked on the server (POST /psychologists/private-notes/verify
 * sets an httpOnly unlock cookie for 15 minutes, for this login). Without that
 * unlock it answers 403 NOTES_LOCKED, and the screen asks for the password again.
 */

import { psychologistApi } from '@/lib/api/staff';

export const NOTES_LOCKED = 'NOTES_LOCKED';

/** Whether koott-b says this session has private notes (the "Unlock" shows only then). */
export const hasPrivateNotes = (session) => session?.has_private_notes === true;

/** A NOTES_LOCKED answer (no unlock, an expired one, or one from an earlier login). */
export const isNotesLocked = (err) => err?.code === NOTES_LOCKED;

/**
 * Read one session's private notes with the unlock the browser holds.
 * Resolves { locked: false, notes } (notes null when there are none) or
 * { locked: true, message } on NOTES_LOCKED; any other failure throws.
 */
export async function readPrivateNotes(sessionId) {
  try {
    const body = await psychologistApi.getPrivateNotes(sessionId);
    const notes = body?.data?.private_notes;
    return { locked: false, notes: typeof notes === 'string' && notes.trim() ? notes : null };
  } catch (err) {
    if (isNotesLocked(err)) return { locked: true, message: err.message || '' };
    throw err;
  }
}

/**
 * Check the notes password on the server, then (with a session id) read that
 * session's notes. A wrong password throws with koott-b's message ("Incorrect
 * password", or the 429 after five wrong tries).
 */
export async function unlockPrivateNotes(password, sessionId) {
  const r = await psychologistApi.verifyPrivateNotePassword(password);
  if (!r?.success) throw new Error(r?.error || r?.message || 'Incorrect password');
  if (!sessionId) return { locked: false, notes: null };
  return readPrivateNotes(sessionId);
}
