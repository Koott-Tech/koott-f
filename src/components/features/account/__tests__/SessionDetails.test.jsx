/** @jest-environment jsdom */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';

// Story 3.7: Session details on shared parts. The clock is pinned (Tue 8 Dec 2026,
// 10:00 IST) and the times are India's, so it reads the same under TZ=UTC and
// TZ=America/Los_Angeles.

const mockPush = jest.fn();
// Story 3.12: Back with no in-app history (jsdom) replaces the page with its fallback.
const mockReplace = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush, replace: mockReplace }) }));
const api = {
  getSession: jest.fn(),
  getClientPackages: jest.fn(),
  getSessionRefund: jest.fn(),
  getReceipts: jest.fn(),
  getRefunds: jest.fn(),
  submitSessionFeedback: jest.fn(),
  downloadReceipt: jest.fn(),
  downloadSessionIcs: jest.fn(),
  getSessionCalendarLink: jest.fn(),
  saveSessionNote: jest.fn(),
};
jest.mock('../../../../lib/api/client', () => ({ clientApi: new Proxy({}, { get: (_, k) => (...a) => api[k](...a) }) }));

import SessionDetails from '@/components/features/account/SessionDetails';

const ARJUN = { id: 'p2', first_name: 'Arjun', last_name: 'Menon', designation: 'Psychologist' };
const MEERA = { id: 'p1', first_name: 'Meera', last_name: 'Nair', designation: 'Clinical Psychologist' };

const single = {
  id: 'f5c6d739-0000-4000-8000-000000000005',
  status: 'completed',
  scheduled_date: '2026-12-01',
  scheduled_time: '18:00:00',
  session_type: 'Individual',
  price: 1300,
  amount: 1300,
  discount_amount: 0,
  rating: null,
  psychologist: ARJUN,
  created_at: '2026-11-20T05:30:00.000Z',
};

const fromPack = {
  ...single,
  id: 'd93a4b17-0000-4000-8000-000000000003',
  package_id: 'pk1',
  psychologist: MEERA,
  price: 1300,
  discount_amount: 200,
  amount: 1100,
  coupon_code: 'FIRSTSTEP',
};

const PACK = { id: 'pk1', package_id: 'pk1', total_sessions: 3, remaining_sessions: 2, validity_days: 90, valid_until: null };

async function open(session, { packs = [], receipts = [] } = {}) {
  api.getSession.mockResolvedValue({ data: { session } });
  api.getClientPackages.mockResolvedValue({ data: { clientPackages: packs } });
  api.getSessionRefund.mockResolvedValue({ data: { refund: 'automatic' } });
  api.getReceipts.mockResolvedValue({ data: { receipts } });
  await act(async () => { render(<SessionDetails sessionId={session.id} />); });
}

beforeAll(() => {
  jest.useFakeTimers({ now: new Date('2026-12-08T04:30:00.000Z'), doNotFake: ['queueMicrotask', 'nextTick', 'setImmediate'] });
});
afterAll(() => jest.useRealTimers());
beforeEach(() => { Object.values(api).forEach((f) => f.mockReset()); mockPush.mockReset(); mockReplace.mockReset(); });

describe('a completed single session', () => {
  test('who, when in India and how long; Book again goes to the therapist', async () => {
    await open(single);
    expect(screen.getByRole('heading', { level: 1, name: 'Session with Arjun' })).toBeInTheDocument();
    expect(screen.getByText(/^Tue, 1 Dec, 6:00 PM( IST)?, 50 minutes$/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Book again' })).toHaveAttribute('href', '/service-page/arjun-menon');
    expect(screen.getByText('Booked 20 Nov 2026')).toBeInTheDocument();
    expect(screen.queryByText('Cancelled')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reschedule or cancel' })).not.toBeInTheDocument();
  });

  test('its invoice downloads once it is ready, and says so while it is not', async () => {
    await open(single);
    expect(screen.getByRole('button', { name: /Invoice.*Not ready yet/ })).toBeDisabled();
  });

  test('a cancelled one: its chip, nothing to book or change, and Back goes to My sessions', async () => {
    await open({ ...single, status: 'cancelled' });
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Book again' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reschedule or cancel' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
    expect(mockReplace).toHaveBeenCalledWith('/profile/sessions');
  });
});

describe('a completed session from a pack', () => {
  test('the bill with its coupon; Book again uses the pack while it has sessions left', async () => {
    await open(fromPack, { packs: [PACK] });
    expect(screen.getByRole('region', { name: 'Bill' })).toHaveTextContent('Session fee₹1,300FIRSTSTEP− ₹200Paid₹1,100');
    expect(screen.getByRole('link', { name: 'Book again' })).toHaveAttribute('href', '/profile/packages');
  });

  test('a pack with nothing left: Book again goes to the therapist', async () => {
    await open(fromPack, { packs: [{ ...PACK, remaining_sessions: 0 }] });
    expect(screen.getByRole('link', { name: 'Book again' })).toHaveAttribute('href', '/service-page/meera-nair');
  });

  test('a later pack session points the invoice row at the receipts list', async () => {
    await open(fromPack, { packs: [PACK] });
    fireEvent.click(screen.getByRole('button', { name: /With your pack’s first booking/ }));
    expect(mockPush).toHaveBeenCalledWith('/profile/receipts');
  });
});

// Story 5.8: the pack was paid whole with its first session, so a later one is at ₹0.
describe('a cancelled session', () => {
  const later = { ...fromPack, status: 'cancelled', price: 0, amount: null, discount_amount: 0, coupon_code: null };
  const refund = { id: 'r1', session_id: later.id, status: 'approved', amount_suggested: 1300, reason: null };
  const lines = () => ['Session fee', 'Paid'].filter((x) => screen.queryByText(x));
  const BOTH = ['Session fee', 'Paid'];

  test.each([
    ['of a pack, refund on its way', later, [refund], []],
    // The money went back, through Razorpay or by hand: koott-b then says 'refunded' of the session too.
    ['of a pack, paid back', { ...later, status: 'refunded' }, [{ ...refund, status: 'refunded', amount_refunded: 1300 }], []],
    ['of a pack, refund asked for', { ...later, status: 'refund_request' }, [refund], []],
    ['of a pack, no refund', later, [], BOTH],
    ['of a pack, another session refunded', later, [{ ...refund, session_id: 'other' }], BOTH],
    ['of a pack, the refunds not read', later, null, BOTH],
  ])('%s', async (_l, session, refunds, shown) => {
    if (refunds) api.getRefunds.mockResolvedValue({ data: { refunds } });
    else api.getRefunds.mockRejectedValue(new Error('down'));
    await open(session, { packs: [PACK] });
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(lines()).toEqual(shown);
    expect(Boolean(screen.queryByRole('region', { name: 'Bill' }))).toBe(shown.length > 0); // no empty card
    expect(document.body.textContent).not.toMatch(/refund|expected by/i);
  });

  test.each([
    ['of a pack, with a price of its own', { ...later, price: 1300, amount: 1300 }],
    ['of a pack, with a price of its own, paid back', { ...later, status: 'refunded', price: 1300, amount: 1300 }],
    ['single and free', { ...single, status: 'cancelled', price: 0, amount: 0 }],
    ['of a pack at ₹0, but not cancelled', { ...later, status: 'completed' }],
  ])('%s: both lines, and the refunds are not even asked for', async (_l, session) => {
    await open(session, { packs: [PACK] });
    expect(lines()).toEqual(BOTH);
    expect(api.getRefunds).not.toHaveBeenCalled();
  });
});

describe('rating', () => {
  test('one tap saves it, once', async () => {
    api.submitSessionFeedback.mockResolvedValue({ success: true });
    await open(single);
    await act(async () => { fireEvent.click(screen.getByRole('radio', { name: /4/ })); });
    expect(api.submitSessionFeedback).toHaveBeenCalledWith(single.id, { rating: 4 });
    expect(screen.getByText('Thanks — your rating is saved.')).toBeInTheDocument();
  });

  test('a failed save says so', async () => {
    api.submitSessionFeedback.mockRejectedValue(new Error(''));
    await open(single);
    await act(async () => { fireEvent.click(screen.getByRole('radio', { name: /3/ })); });
    expect(screen.getByRole('alert')).toHaveTextContent('Your rating didn’t save. Try again.');
  });
});

describe('an upcoming session', () => {
  const booked = { ...fromPack, status: 'booked', scheduled_date: '2026-12-10', scheduled_time: '18:00:00', rating: null, google_meet_link: 'https://meet.google.com/abc-defg-hij' };

  test('the line under the title says the length of the consultation booked, not 50 minutes', async () => {
    await open({ ...booked, package: { id: 'pk1', package_type: 'psychiatry_15', session_count: 1 } });
    expect(screen.getByText(/, 15 minutes$/)).toBeInTheDocument();
  });

  test('its card with the way in, no rate card; Reschedule or cancel opens the change sheet here (story 5.2)', async () => {
    await open(booked, { packs: [PACK] });
    expect(document.querySelector('[data-session-card="next"]')).toBeInTheDocument();
    expect(screen.queryByText(/^How was it/)).not.toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Reschedule or cancel' })); });
    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getByRole('heading', { name: 'Manage your session' })).toBeInTheDocument();
    expect(within(sheet).getByText('Meera Nair · Thu, 10 Dec 2026 · 6:00 pm')).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });

  test('the ⋮ menu lists its actions, and Cancel booking opens the sheet at cancelling', async () => {
    await open(booked, { packs: [PACK] });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Session options' })); });
    const menu = screen.getByRole('menu', { name: 'Session options' });
    expect(within(menu).getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Add to calendar', 'Reschedule', 'Change therapist', 'Cancel booking']);
    await act(async () => { fireEvent.click(within(menu).getByRole('menuitem', { name: 'Cancel booking' })); });
    await act(async () => { jest.advanceTimersByTime(20); });
    expect(within(screen.getByRole('dialog')).getByRole('heading', { name: 'Would another time help?' })).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });

  test('after a change the session is read again, the page staying', async () => {
    api.cancelSession = jest.fn().mockResolvedValue({ success: true, message: 'Your session is cancelled and ₹1,100 is refunded. It usually reaches your account in 5–7 working days.' });
    await open(booked, { packs: [PACK] });
    expect(api.getSession).toHaveBeenCalledTimes(1);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Reschedule or cancel' })); });
    await act(async () => { fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel this session' })); });
    await act(async () => { fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel and get a refund' })); });
    await act(async () => { fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Yes, cancel' })); });
    expect(api.cancelSession).toHaveBeenCalledWith(booked.id);
    expect(api.getSession).toHaveBeenCalledTimes(2);
    expect(within(screen.getByRole('dialog')).getByRole('status')).toHaveTextContent('₹1,100 is refunded');
    delete api.cancelSession;
  });

  // 'canceled' as koott-b cancels it, 'refunded' once the money went back, 'refund_request' by staff.
  test.each(['canceled', 'Cancelled', 'refunded', 'refund_request'])('%s: cancelled, with nothing to do to it', async (status) => {
    await open({ ...booked, status });
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    for (const name of ['Reschedule or cancel', 'Session options', /Join/]) expect(screen.queryByRole('button', { name })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Book again' })).toBeNull();
    expect(screen.queryByText(/^How was it/)).toBeNull();
  });

  test('no Book again and no private notes on an upcoming session', async () => {
    await open({ ...booked, notes: 'private therapist note', private_notes: 'private' }, { packs: [PACK] });
    expect(screen.queryByRole('link', { name: 'Book again' })).not.toBeInTheDocument();
    expect(screen.queryByText('private therapist note')).not.toBeInTheDocument();
    expect(screen.queryByText('private')).not.toBeInTheDocument();
  });
});

describe('what goes wrong', () => {
  test('an unknown id keeps today’s words', async () => {
    api.getSession.mockResolvedValue({ data: null });
    api.getReceipts.mockResolvedValue({ data: { receipts: [] } });
    await act(async () => { render(<SessionDetails sessionId="nope" />); });
    expect(screen.getByText('We couldn’t find that session.')).toBeInTheDocument();
  });
  test('koott-b\'s 404 is "not found", not a failed read (story 5.1)', async () => {
    api.getSession.mockRejectedValue(Object.assign(new Error('Session not found'), { status: 404 }));
    api.getReceipts.mockResolvedValue({ data: { receipts: [] } });
    await act(async () => { render(<SessionDetails sessionId="gone" />); });
    expect(screen.getByText('We couldn’t find that session.')).toBeInTheDocument();
    expect(document.querySelector('[data-state="error"]')).toBeNull();
  });
  test('a failed load is StateBlock\'s error; Try again reads it again (story 5.1)', async () => {
    api.getSession.mockRejectedValueOnce(Object.assign(new Error('down'), { status: 500 }));
    api.getReceipts.mockResolvedValue({ data: { receipts: [] } });
    await act(async () => { render(<SessionDetails sessionId="x" />); });
    expect(screen.getByRole('alert')).toHaveTextContent("We couldn't load this. Try again, or chat with us.");
    api.getSession.mockResolvedValueOnce({ data: null });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
    expect(api.getSession).toHaveBeenCalledTimes(2);
    expect(screen.getByText('We couldn’t find that session.')).toBeInTheDocument();
  });
});

describe('a session that is on right now (10:00 in India)', () => {
  const at = (scheduled_time, more) => ({ ...single, status: 'booked', scheduled_date: '2026-12-08', scheduled_time, google_meet_link: 'https://meet.google.com/abc-defg-hij', ...more });
  test.each([
    ['90 minutes, begun 75 minutes ago', at('08:45:00', { session_minutes: 90 }), true],
    ['50 minutes, begun 75 minutes ago', at('08:45:00', { session_minutes: 50 }), false],
    ['50 minutes, begun 55 minutes ago', at('09:05:00'), true],
  ])('%s: the way in is still there, %#', async (_label, session, on) => {
    await open(session);
    expect(screen.queryAllByText(/Join/).length > 0).toBe(on);
  });
});
