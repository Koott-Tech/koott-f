jest.mock('next/font/google', () => ({ Gochi_Hand: () => ({ className: 'hand' }) }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('../../../lib/api/client', () => ({ clientApi: {} }));
jest.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({}) }));
jest.mock('../../features/account/shared', () => ({ CalendarMenu: () => null, placeOf: () => ({}) }));

import { noteErrorText, NOTE_RETRY } from '../Account2';

describe('what a failed note save says', () => {
  it('asks to retry on a network error (no status)', () => {
    expect(noteErrorText(new TypeError('Failed to fetch'))).toBe(NOTE_RETRY);
  });
  it('asks to retry on a server error', () => {
    expect(noteErrorText(Object.assign(new Error('Could not save the note just now.'), { status: 500 }))).toBe(NOTE_RETRY);
  });
  it('passes on the server\'s reason for a 4xx', () => {
    const err = Object.assign(new Error('This session is over, so it can no longer take a note.'), { status: 409 });
    expect(noteErrorText(err)).toBe(err.message);
  });
  it('falls back to retry when a 4xx carries no message', () => {
    expect(noteErrorText({ status: 404 })).toBe(NOTE_RETRY);
  });
});
