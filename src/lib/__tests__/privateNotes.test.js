/** @jest-environment jsdom */
// Story 11.1 (requirement 7; SB-16): private notes come from koott-b only after the
// server-side unlock. lib/privateNotes reads them through psychologistApi; a 403
// NOTES_LOCKED is "locked" (the prompt comes back), and never signs anyone out.
import { hasPrivateNotes, readPrivateNotes, unlockPrivateNotes } from '@/lib/privateNotes';
import { psychologistApi } from '@/lib/api/staff';

const API = process.env.NEXT_PUBLIC_API_URL;
/** A fetch answer (jsdom has no Response): { ok, status, headers.get, json, text }. */
const json = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  statusText: '',
  headers: { get: () => null },
  json: async () => body,
  text: async () => JSON.stringify(body),
  clone() { return json(status, body); },
});

let calls;
function answer(routes) {
  calls = [];
  global.fetch = jest.fn(async (url, init = {}) => {
    const path = String(url).replace(API, '');
    calls.push({ path, method: init.method || 'GET', credentials: init.credentials, body: init.body });
    const r = routes[`${init.method || 'GET'} ${path}`];
    if (!r) throw new Error(`unexpected ${path}`);
    return r();
  });
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem('userData', JSON.stringify({ id: 'p1', role: 'psychologist' }));
  localStorage.setItem('authRememberUntil', String(Date.now() + 60_000));
});
afterEach(() => { jest.restoreAllMocks(); delete global.fetch; });

describe('lib/privateNotes', () => {
  it('has_private_notes alone says whether a session has notes', () => {
    expect(hasPrivateNotes({ has_private_notes: true })).toBe(true);
    expect(hasPrivateNotes({ has_private_notes: false, summary_notes: 'old shape' })).toBe(false);
    expect(hasPrivateNotes(null)).toBe(false);
  });

  it('reads GET /psychologists/sessions/:id/private-notes with the cookie', async () => {
    answer({ 'GET /psychologists/sessions/s%201/private-notes': () => json(200, { success: true, data: { private_notes: 'Only mine' } }) });
    await expect(readPrivateNotes('s 1')).resolves.toEqual({ locked: false, notes: 'Only mine' });
    expect(calls[0].credentials).toBe('include');
  });

  it('a session without notes reads as null', async () => {
    answer({ 'GET /psychologists/sessions/s1/private-notes': () => json(200, { success: true, data: { private_notes: null } }) });
    await expect(readPrivateNotes('s1')).resolves.toEqual({ locked: false, notes: null });
  });

  it('403 NOTES_LOCKED is "locked", and the therapist stays signed in', async () => {
    answer({
      'GET /psychologists/sessions/s1/private-notes': () =>
        json(403, { success: false, code: 'NOTES_LOCKED', message: 'Enter your private notes password to see these notes.' }),
    });
    await expect(readPrivateNotes('s1')).resolves.toEqual({
      locked: true, message: 'Enter your private notes password to see these notes.',
    });
    expect(localStorage.getItem('userData')).not.toBeNull();
    expect(localStorage.getItem('auth_error')).toBeNull();
  });

  it('any other failure throws', async () => {
    answer({ 'GET /psychologists/sessions/s9/private-notes': () => json(404, { success: false, code: 'NOT_FOUND', message: 'Session not found' }) });
    await expect(readPrivateNotes('s9')).rejects.toMatchObject({ status: 404 });
  });

  it('unlock: verify on the server first, then the notes', async () => {
    answer({
      'POST /psychologists/private-notes/verify': () => json(200, { success: true, data: { valid: true, unlocked_until: '2026-12-12T10:15:00Z' } }),
      'GET /psychologists/sessions/s1/private-notes': () => json(200, { success: true, data: { private_notes: 'Only mine' } }),
    });
    await expect(unlockPrivateNotes('pw', 's1')).resolves.toEqual({ locked: false, notes: 'Only mine' });
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual([
      'POST /psychologists/private-notes/verify', 'GET /psychologists/sessions/s1/private-notes',
    ]);
    expect(JSON.parse(calls[0].body)).toEqual({ password: 'pw' });
  });

  it('a wrong password throws koott-b\'s message and reads nothing', async () => {
    answer({ 'POST /psychologists/private-notes/verify': () => json(400, { success: false, code: 'BAD_REQUEST', message: 'Incorrect password' }) });
    await expect(unlockPrivateNotes('nope', 's1')).rejects.toThrow('Incorrect password');
    expect(calls).toHaveLength(1);
  });

  it('the 429 after five wrong tries shows koott-b\'s words', async () => {
    answer({
      'POST /psychologists/private-notes/verify': () =>
        json(429, { success: false, code: 'RATE_LIMITED', message: 'Too many wrong passwords. Please try again in 15 minutes.' }),
    });
    await expect(unlockPrivateNotes('nope', 's1')).rejects.toThrow('Too many wrong passwords. Please try again in 15 minutes.');
  });

  it('psychologistApi.getPrivateNotes is the one route that carries notes', () => {
    expect(typeof psychologistApi.getPrivateNotes).toBe('function');
  });
});
