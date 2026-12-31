/** @jest-environment jsdom */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';

// Story 3.5, and the design of 31 Dec. The clock is pinned (Tue 8 Dec 2026, 10:00 IST)
// and the times are India's, so it reads the same under TZ=UTC and TZ=America/Los_Angeles.

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush, back: mockBack, replace: mockReplace }) }));
const mockLogout = jest.fn();
jest.mock('../../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: null, logout: mockLogout }) }));
const api = {
  getProfile: jest.fn(),
  getSessions: jest.fn(),
};
jest.mock('../../../../lib/api/client', () => ({ clientApi: new Proxy({}, { get: (_, k) => (...a) => api[k](...a) }) }));

import Account, { accountInitials, monthYear, nextSessionOf, openPackOf, prettyPhone } from '@/components/features/account/Account';

const PROFILE = {
  first_name: 'Asha',
  last_name: 'Menon',
  phone_number: '+919876543210',
  time_zone: 'Asia/Kolkata',
  created_at: '2025-03-14T09:20:00.000Z',
};
const MEERA = { id: 'p1', first_name: 'Meera', last_name: 'Nair', designation: 'Clinical Psychologist' };
const NEXT = {
  id: 'b7e1c2d4-0000-4000-8000-000000000001',
  status: 'booked',
  scheduled_date: '2026-12-10',
  scheduled_time: '18:00:00',
  psychologist: MEERA,
  google_meet_link: 'https://meet.google.com/kot-tegt-abc',
  client_note: null,
};
const LATER = { ...NEXT, id: 'c81f2a90-0000-4000-8000-000000000002', scheduled_date: '2026-12-17' };
const DONE = { ...NEXT, id: 'd93a4b17-0000-4000-8000-000000000003', status: 'completed', scheduled_date: '2026-11-26' };
const PACK = { id: 'pk1', total_sessions: 3, remaining_sessions: 2, remaining_sessions_for_booking: 2, validity_days: 90, valid_until: null, purchased_at: '2026-11-20T11:04:00.000Z' };

async function open({ profile = PROFILE, sessions = [LATER, NEXT, DONE] } = {}) {
  api.getProfile.mockResolvedValue({ data: { client: profile } });
  api.getSessions.mockResolvedValue({ data: { sessions } });
  await act(async () => { render(<Account />); });
}

beforeAll(() => {
  jest.useFakeTimers({ now: new Date('2026-12-08T04:30:00.000Z'), doNotFake: ['queueMicrotask', 'nextTick', 'setImmediate'] });
});
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset());
  mockPush.mockReset();
  mockBack.mockReset();
  mockReplace.mockReset();
  mockLogout.mockReset();
});

describe('Account (Figma 10947:10595)', () => {
  test('who you are, the shortcuts, the next session and self help, from the same reads', async () => {
    await open();
    expect(api.getProfile).toHaveBeenCalledTimes(1);
    expect(api.getSessions).toHaveBeenCalledWith({ page: 1, limit: 50 });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: 'Asha Menon' })).toBeInTheDocument();
    expect(screen.getByText('AM')).toBeInTheDocument();
    expect(screen.getByText('(+91) 98765 43210')).toBeInTheDocument();
    expect(screen.getByText("Since Mar '25")).toBeInTheDocument();
    const to = (name) => screen.getByRole('link', { name }).getAttribute('href');
    expect(to('My sessions')).toBe('/profile/sessions');
    expect(to('Reports and prescription')).toBe('/profile/reports');
    expect(to('Help and care team')).toBe('/profile/help');
    expect(to('Self help and assessments')).toBe('/assessments');
    // The soonest still ahead.
    const next = screen.getByRole('region', { name: 'Next session' });
    expect(next).toHaveTextContent(/Thu, 10 Dec, 6:00 PM( IST)?With Meera, in 2 days/);
    expect(within(next).getByRole('link', { name: 'View your next session' })).toHaveAttribute('href', '/profile/sessions');
  });

  test('the menu: Personal Details, Reschedule (to My sessions), Log out', async () => {
    await open();
    const choose = async (name) => {
      await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Account options' })); });
      const menu = screen.getByRole('menu', { name: 'Account options' });
      expect(within(menu).getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Personal Details', 'Reschedule', 'Log out']);
      await act(async () => { fireEvent.click(within(menu).getByRole('menuitem', { name })); });
      await act(async () => { jest.advanceTimersByTime(500); });
      return mockPush.mock.calls.at(-1)[0];
    };
    expect(await choose('Personal Details')).toBe('/profile/profile');
    expect(await choose('Reschedule')).toBe('/profile/sessions');
    expect(mockLogout).not.toHaveBeenCalled();
    expect(await choose('Log out')).toBe('/');
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });

  test('Back goes Home when there is no in-app history', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
    // Story 3.12: with a replace, so a second Back does not come back here.
    expect(mockReplace).toHaveBeenCalledWith('/');
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockBack).not.toHaveBeenCalled();
  });

  test('nothing ahead: "Nothing booked yet" and Find a therapist', async () => {
    await open({ sessions: [DONE] });
    expect(screen.getByText('Nothing booked yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Find a therapist' })).toHaveAttribute('href', '/book-malayali-psychologists');
  });
});

describe('a read that fails (story 5.1)', () => {
  test('sessions fail: one error block with Try again, never "Nothing booked yet"; Try again re-runs that read only', async () => {
    api.getProfile.mockResolvedValue({ data: { client: PROFILE } });
    api.getSessions.mockRejectedValueOnce(Object.assign(new Error('down'), { status: 500 })).mockResolvedValue({ data: { sessions: [NEXT] } });
    await act(async () => { render(<Account />); });
    expect(document.querySelector('[data-state="error"]')).toBeInTheDocument();
    expect(screen.queryByText('Nothing booked yet')).toBeNull();
    // Who you are still shows (the profile read did not fail).
    expect(screen.getByRole('heading', { level: 1, name: 'Asha Menon' })).toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
    expect(api.getSessions).toHaveBeenCalledTimes(2);
    expect(api.getProfile).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-state="error"]')).toBeNull();
    expect(screen.getByRole('region', { name: 'Next session' })).toBeInTheDocument();
  });

  test('a failed profile read alone keeps the old fallback, no error block', async () => {
    api.getProfile.mockRejectedValue(new Error('down'));
    api.getSessions.mockResolvedValue({ data: { sessions: [NEXT] } });
    await act(async () => { render(<Account />); });
    expect(document.querySelector('[data-state="error"]')).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Your account' })).toBeInTheDocument();
  });
});

describe('the helpers', () => {
  test('prettyPhone prints an Indian mobile as the design does', () => {
    expect(prettyPhone('+919876543210')).toBe('(+91) 98765 43210');
    expect(prettyPhone('+447700900123')).toBe('+447700900123');
  });
  test('monthYear is India\'s month', () => {
    expect(monthYear('2025-03-14T09:20:00.000Z')).toBe("Since Mar '25");
    expect(monthYear('2025-03-31T20:00:00.000Z')).toBe("Since Apr '25");
    expect(monthYear(null)).toBe('');
  });
  test('nextSessionOf: open statuses, not over an hour ago, soonest first', () => {
    const now = new Date('2026-12-08T04:30:00.000Z').getTime();
    expect(nextSessionOf([LATER, NEXT, DONE], now).id).toBe(NEXT.id);
    expect(nextSessionOf([DONE], now)).toBeNull();
  });
  test('openPackOf: the newest pack with sessions left', () => {
    expect(openPackOf([{ ...PACK, remaining_sessions: 0, remaining_sessions_for_booking: 0 }])).toBeNull();
    expect(openPackOf([PACK]).id).toBe('pk1');
    // Story 8.2: a plan that has ended is not an open pack; one still running is.
    const ended = { ...PACK, id: 'pl1', plan_id: 'plan-1', expires_at: '2020-01-01T00:00:00.000Z' };
    expect(openPackOf([ended])).toBeNull();
    expect(openPackOf([{ ...ended, expires_at: '2099-01-01T00:00:00.000Z' }]).id).toBe('pl1');
  });
  test('accountInitials: two letters, also of a single name', () => {
    expect(accountInitials('Asha Menon')).toBe('AM');
    expect(accountInitials('Anu')).toBe('AN');
  });
});
