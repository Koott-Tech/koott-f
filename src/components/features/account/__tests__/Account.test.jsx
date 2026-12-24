/** @jest-environment jsdom */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';

// Story 3.5: Account on shared parts. The clock is pinned (Tue 8 Dec 2026, 10:00 IST)
// and the times are India's, so it reads the same under TZ=UTC and TZ=America/Los_Angeles.

jest.mock('next/font/google', () => ({ Gochi_Hand: () => ({ className: 'hand' }) }));
const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush, back: mockBack, replace: mockReplace }) }));
const mockLogout = jest.fn();
jest.mock('../../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: null, logout: mockLogout }) }));
const api = {
  getProfile: jest.fn(),
  getSessions: jest.fn(),
  getClientPackages: jest.fn(),
  getSessionRefund: jest.fn(),
  saveSessionNote: jest.fn(),
  downloadSessionIcs: jest.fn(),
  getSessionCalendarLink: jest.fn(),
};
jest.mock('../../../../lib/api/client', () => ({ clientApi: new Proxy({}, { get: (_, k) => (...a) => api[k](...a) }) }));

import Account, { monthYear, nextSessionOf, openPackOf, prettyPhone, zoneRowOf } from '@/components/features/account/Account';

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

async function open({ profile = PROFILE, sessions = [LATER, NEXT, DONE], packs = [PACK] } = {}) {
  api.getProfile.mockResolvedValue({ data: { client: profile } });
  api.getSessions.mockResolvedValue({ data: { sessions } });
  api.getClientPackages.mockResolvedValue({ data: { clientPackages: packs } });
  api.getSessionRefund.mockResolvedValue({ data: { refund: 'automatic' } });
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

describe('the five blocks, from the same three reads', () => {
  test('who you are, the shortcuts, the pack, the next session and the rest', async () => {
    await open();
    expect(api.getProfile).toHaveBeenCalledTimes(1);
    expect(api.getSessions).toHaveBeenCalledWith({ page: 1, limit: 50 });
    expect(api.getClientPackages).toHaveBeenCalledTimes(1);

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: 'Asha Menon' })).toBeInTheDocument();
    expect(screen.getByText('(+91) 98765 43210')).toBeInTheDocument();
    expect(screen.getByText("Since Mar '25")).toBeInTheDocument();

    // The pack: Validity and the "n/N left" pill (Q14), Book Follow-up to the packages.
    const pack = document.querySelector('[data-pack-card]');
    expect(within(pack).getByText('Validity')).toBeInTheDocument();
    expect(within(pack).getByText('3 Months')).toBeInTheDocument();
    expect(within(pack).getByText('2/3 left')).toBeInTheDocument();
    fireEvent.click(within(pack).getByRole('button', { name: /Book Follow-up/ }));
    expect(mockPush).toHaveBeenCalledWith('/profile/packages');

    // The next session is the soonest still ahead, IST first; no second clock in India.
    const card = document.querySelector('[data-session-card="next"]');
    expect(within(card).getByText('Meera Nair')).toBeInTheDocument();
    const clock = card.querySelector('[data-session-clock]');
    expect(clock).toHaveTextContent(/^Thu 10 Dec, 6:00 PMIST$/);
    expect(within(card).getByRole('link', { name: 'https://meet.google.com/kot-tegt-abc' })).toHaveAttribute('href', 'https://meet.google.com/kot-tegt-abc');
    // Two days ahead: Join waits for its window.
    expect(within(card).getByRole('button', { name: /Join/ })).toBeDisabled();
    expect(within(card).getByRole('button', { name: 'Send a note...' })).toBeInTheDocument();
  });

  test('the rows go where they went; the Time zone row reads IST in India (Q17)', async () => {
    await open();
    const go = (name) => { fireEvent.click(screen.getByRole('button', { name })); return mockPush.mock.calls.at(-1)[0]; };
    expect(go('Personal details')).toBe('/profile/profile');
    expect(go('Payments')).toBe('/profile/payments');
    expect(go('Self Help & Assessments')).toBe('/assessments');
    expect(go(/My\s*Sessions/)).toBe('/profile/sessions');
    expect(go(/Reports &\s*Prescription/)).toBe('/profile/reports');
    expect(screen.getByRole('link', { name: /Help &\s*Care Team/ })).toHaveAttribute('href', expect.stringMatching(/^https:\/\/wa\.me\/918606040400\?text=/));
    expect(screen.getByText('Time zone').closest('div')).toHaveTextContent('IST');
  });

  test('Log out is its own card, not a row of the list; it signs out and goes Home', async () => {
    await open();
    const logOut = screen.getByRole('button', { name: 'Log out' });
    const list = screen.getByRole('button', { name: 'Payments' }).parentElement;
    expect(list).not.toContainElement(logOut);
    fireEvent.click(logOut);
    expect(mockLogout).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith('/');
  });

  test('Back goes Home when there is no in-app history', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
    // Story 3.12: with a replace, so a second Back does not come back here.
    expect(mockReplace).toHaveBeenCalledWith('/');
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockBack).not.toHaveBeenCalled();
  });
});

describe('the next session card', () => {
  test('a client abroad: IST first, then the London time (A1); the Time zone row keeps the country', async () => {
    await open({ profile: { ...PROFILE, time_zone: 'Europe/London' } });
    const clock = document.querySelector('[data-session-clock]');
    expect(clock).toHaveTextContent('Thu 10 Dec, 6:00 PMISTor 12:30 PMGMT');
    expect(screen.getByText('Time zone').closest('div')).toHaveTextContent('UK');
  });

  test('a saved note shows as the NOTES block', async () => {
    await open({ sessions: [{ ...NEXT, client_note: 'Running a little late.' }] });
    expect(screen.getByRole('button', { name: /Your note to your therapist: Running a little late\./ })).toBeInTheDocument();
  });

  test('the ⋮ menu keeps its four rows; Cancel Booking opens the change sheet here (story 5.2)', async () => {
    await open();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Session options' })); });
    const menu = screen.getByRole('menu', { name: 'Session options' });
    expect(within(menu).getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Add to calendar', 'Reschedule', 'Change therapist', 'Cancel Booking']);
    await act(async () => { fireEvent.click(within(menu).getByRole('menuitem', { name: 'Cancel Booking' })); });
    await act(async () => { jest.advanceTimersByTime(20); });
    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getByRole('heading', { name: 'Update your session' })).toBeInTheDocument();
    expect(within(sheet).getByText('Meera Nair · Thu, 10 Dec 2026 · 6:00 pm')).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });

  test('no session ahead: "No session booked yet." and Book a session', async () => {
    await open({ sessions: [DONE], packs: [] });
    expect(screen.getByText('No session booked yet.')).toBeInTheDocument();
    expect(document.querySelector('[data-pack-card]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Book a session/ }));
    expect(mockPush).toHaveBeenCalledWith('/book-malayali-psychologists');
  });
});

describe('a read that fails (story 5.1)', () => {
  test('sessions or packs fail: one error block with Try again, never "No session booked yet"; Try again re-runs those two only', async () => {
    api.getProfile.mockResolvedValue({ data: { client: PROFILE } });
    api.getSessions.mockRejectedValueOnce(Object.assign(new Error('down'), { status: 500 })).mockResolvedValue({ data: { sessions: [NEXT] } });
    api.getClientPackages.mockResolvedValue({ data: { clientPackages: [PACK] } });
    await act(async () => { render(<Account />); });
    expect(document.querySelector('[data-state="error"]')).toBeInTheDocument();
    expect(screen.getByText("We couldn't load this. Try again, or chat with us.")).toBeInTheDocument();
    expect(screen.queryByText('No session booked yet.')).toBeNull();
    expect(document.querySelector('[data-pack-card]')).toBeNull();
    // Who you are still shows (the profile read did not fail).
    expect(screen.getByRole('heading', { level: 1, name: 'Asha Menon' })).toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
    expect(api.getSessions).toHaveBeenCalledTimes(2);
    expect(api.getClientPackages).toHaveBeenCalledTimes(2);
    expect(api.getProfile).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-state="error"]')).toBeNull();
    expect(document.querySelector('[data-pack-card]')).toBeInTheDocument();
  });

  test('a failed profile read alone keeps the old fallback, no error block', async () => {
    api.getProfile.mockRejectedValue(new Error('down'));
    api.getSessions.mockResolvedValue({ data: { sessions: [NEXT] } });
    api.getClientPackages.mockResolvedValue({ data: { clientPackages: [PACK] } });
    await act(async () => { render(<Account />); });
    expect(document.querySelector('[data-state="error"]')).toBeNull();
    expect(document.querySelector('[data-pack-card]')).toBeInTheDocument();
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
  test('zoneRowOf: IST for India, the country elsewhere', () => {
    expect(zoneRowOf('Asia/Kolkata')).toEqual({ code: 'IN', label: 'IST' });
    expect(zoneRowOf('Asia/Dubai')).toEqual({ code: 'AE', label: 'UAE' });
  });
});
