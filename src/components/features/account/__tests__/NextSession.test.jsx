/** @jest-environment jsdom */
import { act, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

// Home's floating next session (Figma 10904:8760): only for a signed-in client with one
// ahead. The clock is pinned (Tue 8 Dec 2026, 10:00 IST).

const mockGet = jest.fn();
jest.mock('../../../../lib/api/client', () => ({ clientApi: { getSessions: (...a) => mockGet(...a) } }));
let mockKind = 'client';
jest.mock('../../../site/useFrameSession', () => ({ useFrameSession: () => ({ kind: mockKind }) }));

import { NextSessionFloat } from '@/components/features/account/NextSession';
import { daysAway, firstNameOf } from '@/components/features/account/sessionData';

const IRENE = { first_name: 'Irene', last_name: 'Cherian' };
const NEXT = { id: 's1', status: 'booked', scheduled_date: '2026-12-10', scheduled_time: '19:00:00', psychologist: IRENE };
const show = () => act(async () => { render(<NextSessionFloat />); });
const card = () => screen.queryByRole('region', { name: 'Next session' });

beforeAll(() => jest.useFakeTimers({ now: new Date('2026-12-08T04:30:00.000Z'), doNotFake: ['queueMicrotask', 'nextTick', 'setImmediate'] }));
afterAll(() => jest.useRealTimers());
beforeEach(() => { mockKind = 'client'; mockGet.mockReset(); });

test('a client with a session ahead: when, who with, how far away, View; the page is marked while it is there', async () => {
  mockGet.mockResolvedValue({ data: { sessions: [NEXT] } });
  await show();
  expect(card()).toHaveTextContent(/Thu, 10 Dec, 7:00 PM( IST)?With Irene, in 2 daysView/);
  expect(screen.getByRole('link', { name: 'View your next session' })).toHaveAttribute('href', '/profile/sessions');
  expect(document.documentElement).toHaveAttribute('data-k-next-session');
});

test('while it can be joined the pill is Join (Figma 8.6)', async () => {
  mockGet.mockResolvedValue({ data: { sessions: [{ ...NEXT, scheduled_date: '2026-12-08', scheduled_time: '10:08:00', google_meet_link: 'https://meet.google.com/abc-defg-hij' }] } });
  await show();
  expect(screen.getByRole('button', { name: 'Join your session' })).toHaveTextContent('Join');
  expect(screen.queryByRole('link', { name: 'View your next session' })).toBeNull();
});

test('nothing ahead, or a failed read: nothing', async () => {
  mockGet.mockResolvedValue({ data: { sessions: [{ ...NEXT, status: 'completed' }] } });
  await show();
  expect(card()).toBeNull();
  mockGet.mockRejectedValue(new Error('down'));
  await show();
  expect(card()).toBeNull();
  expect(document.documentElement).not.toHaveAttribute('data-k-next-session');
});

test.each(['visitor', 'staff'])('a %s: nothing, and the sessions are not asked for', async (kind) => {
  mockKind = kind;
  await show();
  expect(card()).toBeNull();
  expect(mockGet).not.toHaveBeenCalled();
});

test('daysAway counts India\'s days; firstNameOf drops a title', () => {
  const now = new Date('2026-12-08T23:30:00+05:30').getTime();
  expect(daysAway(new Date('2026-12-08T23:45:00+05:30'), now)).toBe('today');
  expect(daysAway(new Date('2026-12-09T00:15:00+05:30'), now)).toBe('tomorrow');
  expect(daysAway(new Date('2026-12-10T19:00:00+05:30'), now)).toBe('in 2 days');
  expect(firstNameOf({ name: 'Dr. Irene Cherian' })).toBe('Irene');
  expect(firstNameOf(null)).toBe('');
});
