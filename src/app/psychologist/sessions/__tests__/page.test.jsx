/** @jest-environment jsdom */
// Story 5.8: on a therapist's own list a session is "Ongoing" until its own length has
// passed, not until 50 minutes have. The clock: 10 Dec 2026, 10:00 IST and some minutes.
import { act, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
globalThis.CSS ??= { escape: (s) => String(s) };
const mockUser = { user: { id: 't-1', role: 'psychologist' } };
const mockNotify = { showError: jest.fn(), showSuccess: jest.fn() };
jest.mock('../../../../contexts/AuthContext', () => ({ useAuth: () => mockUser }));
jest.mock('../../../../contexts/NotificationContext', () => ({ useNotification: () => mockNotify }));
jest.mock('../../../../lib/api/staff', () => ({
  adminApi: {},
  psychologistApi: { getSessions: jest.fn(), getPrivateNotePasswordStatus: () => Promise.resolve({ data: { hasPassword: true } }) },
}));

const { psychologistApi } = require('../../../../lib/api/staff');
const TherapistSessions = require('../page').default;

const session = {
  id: 's-1', psychologist_id: 't-1', client_id: 'c-1', client: { id: 'c-1', first_name: 'Test', last_name: 'Client' },
  scheduled_date: '2026-12-10', scheduled_time: '10:00:00', status: 'booked', session_type: 'individual', created_at: '2026-12-01T09:00:00.000Z',
};

afterEach(() => jest.useRealTimers());

test.each([
  ['a session of 50 minutes', {}, 49, 'Ongoing'],
  ['a session of 50 minutes', {}, 51, 'Pending'],
  ['a couple\'s', { session_type: 'couple' }, 79, 'Ongoing'],
  ['a couple\'s', { session_type: 'couple' }, 81, 'Pending'],
  ['a consultation of 15 minutes', { package: { package_type: 'psychiatry_15' } }, 16, 'Pending'],
  ['one koott-b says is 100 minutes', { session_minutes: 100 }, 99, 'Ongoing'],
  ['one koott-b says is 45 minutes', { session_minutes: 45, session_type: 'couple' }, 46, 'Pending'],
])('%s, %#: after its minutes it is no longer on', async (_l, more, after, says) => {
  jest.useFakeTimers({ now: Date.parse('2026-12-10T10:00:00+05:30') + after * 60_000, doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'queueMicrotask', 'nextTick', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
  psychologistApi.getSessions.mockResolvedValue({ success: true, data: { sessions: [{ ...session, ...more }] } });
  await act(async () => { render(<TherapistSessions />); });
  const row = (await screen.findAllByRole('row')).find((r) => r.textContent.includes('Test Client'));
  expect(row).toHaveTextContent(says);
});
