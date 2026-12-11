// A therapist's sessions and private notes, as koott-b answers them after story 11.1
// (SB-16): session rows carry `has_private_notes`, never the notes; the notes come
// from GET /psychologists/sessions/:id/private-notes only with the unlock cookie
// POST /psychologists/private-notes/verify sets (koott_notes_unlock, Path
// /api/psychologists, 15 minutes, bound to the therapist and the login).
//   psychologistSessions()  GET  /psychologists/sessions
//   notesPasswordStatus()   GET  /psychologists/private-notes/status
//   verifyNotesPassword()   POST /psychologists/private-notes/verify   (NOTES_PASSWORD is right)
//   privateNotes()          GET  /psychologists/sessions/:id/private-notes
//   clientHistory()         GET  /psychologists/clients/:clientId/session-history
// The therapist is USERS.psychologist (Ravi Rao, id p1); the client is Asha Menon.
// The completed session's report links two attachments: one stored before 11.2
// (/api/images/session-attachments/…, koott-b answers 308) and one new (/api/files/…).

import { cookieFrom, sessionUserOf } from '../session.mjs';

export const NOTES_PASSWORD = 'e2e-notes-password';
export const NOTES_UNLOCK_COOKIE = 'koott_notes_unlock';
export const PRIVATE_NOTES = 'Private: worried about sleep; revisit next time.';
export const OLD_ATTACHMENT = '/api/images/session-attachments/3f1c2a70-0001-4c1d-9a00-000000000001.png';
export const NEW_ATTACHMENT = '/api/files/session-attachments/3f1c2a70-0002-4c1d-9a00-000000000002.png';

const THERAPIST_ID = 'p1';
const CLIENT = { id: 'c7d2e9f0-2222-4b1c-8d02-000000000001', first_name: 'Asha', last_name: 'Menon', phone_number: '+919876543210', user: { email: 'asha.menon@e2e.test' } };

export const DONE_SESSION_ID = '5e551011-0000-4000-8000-000000000001';

const REPORT = [
  'Worked on sleep routine; continue next week.',
  '',
  '--- Message to Operations ---',
  'Please book the next session for the same time.',
  '',
  '--- Operation Attachments ---',
  `- [scan-before.png]: ${OLD_ATTACHMENT}`,
  `- [scan-after.png]: ${NEW_ATTACHMENT}`,
].join('\n');

const DONE = {
  id: DONE_SESSION_ID,
  psychologist_id: THERAPIST_ID,
  client_id: CLIENT.id,
  client: CLIENT,
  psychologist_name: 'Ravi Rao',
  scheduled_date: '2026-12-03',
  scheduled_time: '10:00:00',
  status: 'completed',
  session_type: 'individual',
  summary: 'Thank you for today. Try the wind-down routine we discussed.',
  report: REPORT,
  has_private_notes: true,
  created_at: '2026-11-20T09:00:00.000Z',
};

/** GET /psychologists/sessions → data */
export const psychologistSessions = () => ({ sessions: [DONE] });

/** GET /psychologists/private-notes/status → data */
export const notesPasswordStatus = () => ({ hasPassword: true });

const unlockValue = (user, token) => Buffer.from(JSON.stringify({ id: user.id, login: token })).toString('base64url');

/** POST /psychologists/private-notes/verify → 200 + the unlock cookie, or 400 */
export function verifyNotesPassword(ctx) {
  const { token, user } = sessionUserOf(ctx);
  if (!user) return ctx.raw(401, { success: false, code: 'UNAUTHORIZED', message: 'Access token required' });
  if (ctx.body?.password !== NOTES_PASSWORD) {
    return ctx.raw(400, { success: false, code: 'BAD_REQUEST', message: 'Incorrect password' });
  }
  const until = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  return ctx.raw(
    200,
    { success: true, message: 'Password verified', data: { valid: true, unlocked_until: until } },
    { 'Set-Cookie': `${NOTES_UNLOCK_COOKIE}=${unlockValue(user, token)}; Path=/api/psychologists; HttpOnly; SameSite=Lax; Max-Age=900` },
  );
}

/** GET /psychologists/sessions/:id/private-notes → the notes with a good unlock; 403 NOTES_LOCKED; 404 */
export function privateNotes(ctx) {
  const { token, user } = sessionUserOf(ctx);
  if (!user) return ctx.raw(401, { success: false, code: 'UNAUTHORIZED', message: 'Access token required' });
  if (ctx.params.id !== DONE_SESSION_ID || user.id !== THERAPIST_ID) {
    return ctx.raw(404, { success: false, code: 'NOT_FOUND', message: 'Session not found' });
  }
  if (cookieFrom(ctx.headers, NOTES_UNLOCK_COOKIE) !== unlockValue(user, token)) {
    return ctx.raw(403, { success: false, code: 'NOTES_LOCKED', message: 'Enter your private notes password to see these notes.' });
  }
  return ctx.raw(200, { success: true, message: 'Private notes', data: { private_notes: PRIVATE_NOTES } });
}

/** GET /psychologists/clients/:clientId/session-history → data (no notes, has_private_notes on own sessions) */
export function clientHistory(ctx) {
  if (ctx.params.clientId !== CLIENT.id) return ctx.raw(403, { success: false, code: 'FORBIDDEN', message: 'You can open the history of your own clients only.' });
  const { id, client_id, psychologist_id, scheduled_date, scheduled_time, status, summary, report, has_private_notes, psychologist_name } = DONE;
  return { sessions: [{ id, client_id, psychologist_id, scheduled_date, scheduled_time, status, summary, report, has_private_notes, psychologist_name }] };
}
