/** @jest-environment jsdom */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ApiError } from '@/lib/api/errors';

const apiError = ({ message, ...init }) => new ApiError(message, init);

// Story 5.2: the change sheet, step by step. The clock is pinned (Tue 8 Dec 2026, 10:00
// IST); the session is India's 6:00 PM on Thu 10 Dec (56 h ahead) unless a test moves it.
// koott-b's answers are mocked in its shapes; koott-f shows its words and never works
// out a refund.

const api = {
  cancelSession: jest.fn(),
  rescheduleSession: jest.fn(),
  requestSessionChange: jest.fn(),
  switchTherapist: jest.fn(),
  getSessionRefund: jest.fn(),
};
const refundIs = (refund) => api.getSessionRefund.mockResolvedValue({ success: true, data: { refund } });
jest.mock('../../../../../lib/api/client', () => ({ clientApi: new Proxy({}, { get: (_, k) => (...a) => api[k](...a) }) }));
const mockTherapists = jest.fn();
const mockOrder = jest.fn();
jest.mock('../../../../../lib/api/public', () => ({ publicApi: { therapists: { all: (...a) => mockTherapists(...a), order: (...a) => mockOrder(...a) } } }));
const mockClear = jest.fn(() => Promise.resolve());
jest.mock('../../../../../lib/api/useApi', () => ({ clearClientReads: (...a) => mockClear(...a) }));
const mockPush = jest.fn();
let mockPath = '/profile/sessions';
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }), usePathname: () => mockPath }));
const mockSlots = jest.fn();
jest.mock('../../../../../lib/sessionSlots', () => ({
  ...jest.requireActual('../../../../../lib/sessionSlots'),
  fetchSlots: (...a) => mockSlots(...a),
}));

import { ChangeSheet } from '../ChangeSheet';

const MEERA = { id: 'p1', first_name: 'Meera', last_name: 'Nair' };
const base = {
  id: 's1',
  status: 'booked',
  scheduled_date: '2026-12-10',
  scheduled_time: '18:00:00',
  psychologist_id: 'p1',
  psychologist: MEERA,
  session_type: 'individual',
  price: 1100,
  reschedule_count: 0,
};
const FRI_1930 = { date: '2026-12-11', time: '19:30:00', startsAt: '2026-12-11T14:00:00.000Z', label: '7:30 PM' };
const FRI_2030 = { date: '2026-12-11', time: '20:30:00', startsAt: '2026-12-11T15:00:00.000Z', label: '8:30 PM' };
const TZ = 'Asia/Kolkata';

const onClose = jest.fn();
const onChanged = jest.fn();
async function open(session = base, kind, timeZone = TZ) {
  await act(async () => {
    render(<ChangeSheet session={session} kind={kind} isOpen onClose={onClose} onChanged={onChanged} timeZone={timeZone} />);
  });
}
const dialog = () => screen.getByRole('dialog');
const press = async (name) => { await act(async () => { fireEvent.click(within(dialog()).getByRole('button', { name })); }); };
const pickFriday = async (label = '7:30 PM') => {
  await act(async () => { fireEvent.click(within(dialog()).getByRole('button', { name: /^Fri\s*11 December/ })); });
  await act(async () => { fireEvent.click(within(dialog()).getByRole('button', { name: label })); });
};

beforeAll(() => {
  jest.useFakeTimers({ now: new Date('2026-12-08T04:30:00.000Z'), doNotFake: ['queueMicrotask', 'nextTick', 'setImmediate', 'requestAnimationFrame'] });
});
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset());
  mockPath = '/profile/sessions';
  mockOrder.mockReset();
  mockOrder.mockResolvedValue({ data: { order: [] } });
  [mockTherapists, mockClear, mockPush, mockSlots, onClose, onChanged].forEach((f) => f.mockClear());
  refundIs('automatic');
  mockSlots.mockImplementation(async () => ({ '2026-12-11': [FRI_1930, FRI_2030] }));
});

describe('the choices (Manage your session)', () => {
  test('the session line, the three rows in today\'s words, the cancel link', async () => {
    await open();
    expect(screen.getByRole('heading', { name: 'Manage your session' })).toBeInTheDocument();
    expect(within(dialog()).getByText('Meera Nair · Thu, 10 Dec 2026 · 6:00 pm')).toBeInTheDocument();
    expect(within(dialog()).getByRole('button', { name: /Change Date & Time\s*Thu, 10 Dec 2026 · 6:00 PM/ })).toBeInTheDocument();
    expect(within(dialog()).getByRole('button', { name: /Change therapist\s*Meera Nair/ })).toBeInTheDocument();
    const attend = within(dialog()).getByRole('link', { name: /Change how to attend\s*Video/ });
    expect(attend).toHaveAttribute('href', `https://wa.me/918606040400?text=${encodeURIComponent("Hi Koott, I'd like to change how I attend my session with Meera Nair on Thu, 10 Dec 2026 at 6:00 PM.")}`);
    expect(within(dialog()).getByRole('button', { name: 'Cancel this session' })).toBeInTheDocument();
  });

  test('a request already with the team shows its label; the cancel link reads "View cancellation request"', async () => {
    await open({ ...base, change_request: { kind: 'cancel', requested_at: '2026-12-07T10:00:00Z' } });
    expect(within(dialog()).getByText('Cancellation requested')).toBeInTheDocument();
    expect(within(dialog()).getByRole('button', { name: 'View cancellation request' })).toBeInTheDocument();
  });

  test('an assessment row (H83): every change is a WhatsApp to Operations, no call', async () => {
    await open({ ...base, type: 'assessment', session_type: 'free_assessment' });
    const links = within(dialog()).getAllByRole('link');
    expect(links.map((a) => a.getAttribute('href').split('?')[0])).toEqual([
      'https://wa.me/918606040400', 'https://wa.me/918606040400', 'https://wa.me/918606040400', 'https://wa.me/918606040400',
    ]);
    expect(within(dialog()).getByRole('link', { name: 'Cancel this session' }).getAttribute('href'))
      .toContain(encodeURIComponent("Hi Koott, I'd like to cancel my session with Meera Nair on Thu, 10 Dec 2026 at 6:00 pm."));
  });

  test('Change Date & Time opens the time step', async () => {
    await open();
    await press(/Change Date & Time/);
    expect(screen.getByRole('heading', { name: 'Move to' })).toBeInTheDocument();
    expect(within(dialog()).getByText('Now on Thu, 10 Dec, 6:00 PM')).toBeInTheDocument();
    expect(within(dialog()).getByText('Free')).toBeInTheDocument();
    expect(within(dialog()).queryByRole('button', { name: /Time zone/ })).toBeNull();
  });
});

describe('cancel', () => {
  test('24 hours or more: the rule, "Yes, cancel" sends one request, koott-b\'s words come back', async () => {
    let answer;
    api.cancelSession.mockImplementation(() => new Promise((r) => { answer = r; }));
    await open(base, 'cancel');
    // Another time first (Figma 10946:11075): one lime button, the cancel link under it.
    expect(screen.getByRole('heading', { name: 'Would another time help?' })).toBeInTheDocument();
    expect(within(dialog()).getByText('Rescheduling is free.')).toBeInTheDocument();
    await press('Cancel and get a refund');
    expect(within(dialog()).getByText(/It is cancelled at once and refunded automatically\./)).toBeInTheDocument();
    expect(within(dialog()).getByText(/^It is cancelled now\./)).toBeInTheDocument();
    await press('Yes, cancel');
    fireEvent.click(within(dialog()).getByRole('button', { name: /Yes, cancel/ }));
    expect(api.cancelSession).toHaveBeenCalledTimes(1);
    expect(api.cancelSession).toHaveBeenCalledWith('s1');
    const words = 'Your session is cancelled and ₹1,100 is refunded. It usually reaches your account in 5–7 working days.';
    await act(async () => { answer({ success: true, message: words, data: {} }); });
    expect(within(dialog()).getByRole('status')).toHaveTextContent(words);
    expect(onChanged).toHaveBeenCalledTimes(1);
    expect(mockClear).toHaveBeenCalled();
  });

  test('"Pick another time" goes to the free times; nothing is cancelled', async () => {
    await open(base, 'cancel');
    await press('Pick another time');
    expect(screen.getByRole('heading', { name: 'Move to' })).toBeInTheDocument();
    expect(api.cancelSession).not.toHaveBeenCalled();
  });

  test('a session that cost nothing promises no refund', async () => {
    await open({ ...base, price: 0, amount: 0 }, 'cancel');
    expect(within(dialog()).getByRole('button', { name: 'Cancel this session' })).toBeInTheDocument();
    expect(dialog()).not.toHaveTextContent(/refund/);
  });

  // Story 5.8: koott-b says before the click what follows, and the words are the site's; after the
  // click they are koott-b's own.
  const VERIFIED = 'Once your cancellation is verified, your refund is made automatically.';
  const BY_HAND = "Once your cancellation is verified, we'll refund you.";
  test.each([
    ['after_check', `Free cancellation up to 24 hours before your session. ${VERIFIED}`, `It is cancelled now. ${VERIFIED}`],
    ['by_hand', `Free cancellation up to 24 hours before your session. ${BY_HAND}`, `It is cancelled now. ${BY_HAND}`],
    ['automatic', 'Free cancellation up to 24 hours before. It is cancelled at once and refunded automatically.', 'It is cancelled now. If money left your account, it comes back in 5–7 working days.'],
    ['plan', 'Free cancellation up to 24 hours before. It is cancelled at once, and it goes back to your plan.', 'It is cancelled now, and it goes back to your plan.'],
    ['package', 'Free cancellation up to 24 hours before. It is cancelled at once, and it goes back to your package.', 'It is cancelled now, and it goes back to your package.'],
  ])('what follows is "%s"', async (refund, rule, question) => {
    refundIs(refund);
    const message = `Your session is cancelled. ${VERIFIED}`;
    api.cancelSession.mockResolvedValue({ success: true, message, data: { outcome: 'cancelled', refund: null, sessionId: 's1' } });
    await open(base, 'cancel');
    expect(api.getSessionRefund).toHaveBeenCalledTimes(1);
    expect(api.getSessionRefund).toHaveBeenCalledWith('s1');
    const kept = ['plan', 'package'].includes(refund);
    expect(dialog()).toHaveTextContent(kept ? `Rescheduling is free, and your ${refund} stays as it is.` : 'Rescheduling is free.');
    // Only a refund made at once is named on the way in; the others are explained first.
    await press(refund === 'automatic' ? 'Cancel and get a refund' : 'Cancel this session');
    expect(dialog()).toHaveTextContent(`${rule}Less than 24 hours before`);
    expect(dialog()).toHaveTextContent(`${question}Back`);
    expect(dialog()).not.toHaveTextContent(/our team decides|in touch/);
    await press('Yes, cancel');
    expect(screen.getByRole('status').closest('[data-change-step]').textContent).toBe(`${message}Close`);
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['still to come', () => new Promise(() => {})],
    ['not to be had', () => Promise.reject(apiError({ status: 500, message: 'x' }))],
    ['of a koott-b that does not know the question', () => Promise.reject(apiError({ status: 404, message: 'x' }))],
    ['null', () => Promise.resolve({ success: true, data: { refund: null } })],
    ['a word the site does not know', () => Promise.resolve({ success: true, data: { refund: 'toString' } })],
  ])('the answer is %s: nothing about a refund, and it can be cancelled', async (_l, read) => {
    api.getSessionRefund.mockImplementation(read);
    await open(base, 'cancel');
    api.cancelSession.mockResolvedValue({ success: true, message: 'Your session is cancelled.', data: {} });
    await press('Cancel this session');
    expect(dialog()).toHaveTextContent('Free cancellation up to 24 hours before. It is cancelled at once.Less than 24 hours before');
    expect(dialog()).toHaveTextContent('It is cancelled now.Back');
    await press('Yes, cancel');
    expect(within(dialog()).getByRole('status')).toHaveTextContent('Your session is cancelled.');
  });

  test('koott-b says WITHIN_24H (the window crossed meanwhile): the too close to cancel', async () => {
    api.cancelSession.mockRejectedValue(apiError({ status: 409, code: 'WITHIN_24H', message: "Your session is less than 24 hours away, so it can't be cancelled here and isn't refunded." }));
    await open(base, 'cancel');
    await press('Cancel and get a refund');
    await press('Yes, cancel');
    expect(screen.getByRole('heading', { name: 'It’s too close to cancel' })).toBeInTheDocument();
    expect(within(dialog()).getByText('Your session is less than 24 hours away and Meera has kept the time for you, so it can’t be cancelled or refunded.')).toBeInTheDocument();
  });

  test('no answer (network or timeout) stays here with the message, never the late step', async () => {
    api.cancelSession.mockRejectedValue(apiError({ status: 0, code: 'network', message: 'Check your connection and try again.' }));
    await open(base, 'cancel');
    await press('Cancel and get a refund');
    await press('Yes, cancel');
    expect(screen.getByRole('heading', { name: 'Cancel this session?' })).toBeInTheDocument();
    expect(within(dialog()).getByRole('alert')).toHaveTextContent('Check your connection and try again.');
    expect(onChanged).not.toHaveBeenCalled();
  });
});

describe('the late step', () => {
  const soon = { ...base, scheduled_date: '2026-12-08', scheduled_time: '20:00:00' };

  test.each([
    ['reschedule', 'move', 'be moved', 'reschedule'],
    ['switch', 'change therapist', 'go to someone else', 'change the therapist for'],
    ['cancel', 'cancel', 'be cancelled or refunded', 'cancel'],
  ])('under 24 hours, %s says why, keeps the session, and offers a person (Figma 7.16)', async (kind, title, cant, asks) => {
    await open(soon, kind);
    expect(screen.getByRole('heading', { name: `It’s too close to ${title}` })).toBeInTheDocument();
    expect(within(dialog()).getByText(`Your session is less than 24 hours away and Meera has kept the time for you, so it can’t ${cant}.`)).toBeInTheDocument();
    expect(within(dialog()).getByRole('link', { name: 'Something urgent? Talk to our care team' })).toHaveAttribute('href',
      `https://wa.me/918606040400?text=${encodeURIComponent(`Hi Koott, I'd like to ${asks} my session with Meera Nair on Tue, 8 Dec 2026 at 8:00 pm.`)}`);
    await press('Keep my session');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(api.requestSessionChange).not.toHaveBeenCalled();
  });

  test('a request of this kind already with the team says so, without sending another', async () => {
    await open({ ...base, change_request: { kind: 'switch' } }, 'switch');
    expect(within(dialog()).getByRole('status')).toHaveTextContent('Your request is already with our team. We will contact you soon.');
    expect(api.requestSessionChange).not.toHaveBeenCalled();
  });

  test('a package session\'s switch goes to the team with today\'s reason', async () => {
    await open({ ...base, package_group_id: 'g1', session_count: 3 }, 'switch');
    expect(screen.getByRole('heading', { name: 'Change therapist' })).toBeInTheDocument();
    expect(within(dialog()).getByText('This session is part of a package with your therapist, so our team needs to arrange the switch.')).toBeInTheDocument();
    // H99: 56 hours away, so no "Less than 24 hours to go" over the reason.
    expect(within(dialog()).queryByText('Less than 24 hours to go')).not.toBeInTheDocument();
  });
});

describe('change date & time', () => {
  test('a free time, then the check: from, to, ₹0; the IST date and time are sent, and Session moved', async () => {
    api.rescheduleSession.mockResolvedValue({ success: true, message: 'Session rescheduled successfully', data: {} });
    await open(base, 'reschedule');
    await waitFor(() => expect(mockSlots).toHaveBeenCalled());
    expect(mockSlots.mock.calls[0][0]).toBe('p1');
    expect(mockSlots.mock.calls[0][3]).toBe('individual');
    await pickFriday();
    expect(screen.getByRole('heading', { name: 'Move your session?' })).toBeInTheDocument();
    expect(dialog().querySelector('dl')).toHaveTextContent('FromThu, 10 Dec, 6:00 PMToFri, 11 Dec, 7:30 PMTo pay₹0');
    expect(dialog().querySelector('s')).toHaveTextContent('Thu, 10 Dec, 6:00 PM');
    expect(api.rescheduleSession).not.toHaveBeenCalled();
    await press('Move session');
    expect(api.rescheduleSession).toHaveBeenCalledWith('s1', { new_date: '2026-12-11', new_time: '19:30:00', psychologist_id: 'p1', reason: undefined });
    expect(onChanged).toHaveBeenCalled();
    // The full page (Figma 7.9b): what it is now, what it was, and that it was free.
    expect(screen.getByRole('heading', { name: 'Session moved' })).toBeInTheDocument();
    expect(dialog()).toHaveTextContent('Meera knows too');
    expect(dialog()).toHaveTextContent('DateFri, 11 DecWas Thu, 10 DecTime7:30 PM ISTWas 6:00 PM');
    expect(dialog()).toHaveTextContent('Moving feeFree');
    expect(onClose).not.toHaveBeenCalled();
    await press('View session');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith('/profile/sessions/s1');
  });

  test('a client in London checks both times in the clock they picked in', async () => {
    await open(base, 'reschedule', 'Europe/London');
    await act(async () => { fireEvent.click(within(dialog()).getByRole('button', { name: /^Fri\s*11 December/ })); });
    await press('7:30 PM');
    expect(dialog().querySelector('dl')).toHaveTextContent('FromThu, 10 Dec, 12:30 PMToFri, 11 Dec, 2:00 PMTo pay₹0');
  });

  test('the picker is in the client\'s zone, and says how far ahead the therapist is', async () => {
    await open(base, 'reschedule', 'Asia/Dubai');
    expect(within(dialog()).getByText('Now on Thu, 10 Dec, 4:30 PM')).toBeInTheDocument();
    expect(within(dialog()).getByText('Your times in Dubai. Meera is 1 hr 30 min ahead')).toBeInTheDocument();
  });

  test('More dates opens the month in the sheet; its day stays while another month is looked through', async () => {
    const JAN = { date: '2027-01-06', time: '10:00:00', startsAt: '2027-01-06T04:30:00.000Z', label: '10:00 AM' };
    mockSlots.mockImplementation(async (_id, from) => (from === '2027-01-01' ? { '2027-01-06': [JAN] } : { '2026-12-11': [FRI_1930] }));
    api.rescheduleSession.mockResolvedValue({ success: true, message: 'Session rescheduled successfully', data: {} });
    await open(base, 'reschedule');
    await press('More dates');
    await press('Next month');
    await press('Wednesday 6 January, a few left');
    expect(within(dialog()).queryByText('January 2027')).toBeNull();
    await press('More dates');
    await press('Previous month');
    expect(within(dialog()).getByText('December 2026')).toBeInTheDocument();
    await press('10:00 AM');
    await press('Move session');
    expect(api.rescheduleSession).toHaveBeenCalledWith('s1', { new_date: '2027-01-06', new_time: '10:00:00', psychologist_id: 'p1', reason: undefined });
  });

  test('a second move asks for the admin\'s approval first; the reason goes along; koott-b\'s words close it', async () => {
    api.rescheduleSession.mockResolvedValue({ success: true, message: 'Reschedule request sent to admin for approval', data: {} });
    await open({ ...base, reschedule_count: 1 }, 'reschedule');
    await pickFriday();
    expect(screen.getByRole('heading', { name: 'Reschedule Request Approval Required' })).toBeInTheDocument();
    expect(within(dialog()).getByText('This reschedule requires admin approval because this is your 2nd or more reschedule.')).toBeInTheDocument();
    expect(api.rescheduleSession).not.toHaveBeenCalled();
    fireEvent.change(within(dialog()).getByRole('textbox', { name: /Reason for reschedule request/ }), { target: { value: 'Work trip' } });
    await press('Request Reschedule');
    expect(api.rescheduleSession).toHaveBeenCalledWith('s1', { new_date: '2026-12-11', new_time: '19:30:00', psychologist_id: 'p1', reason: 'Work trip' });
    expect(within(dialog()).getByRole('status')).toHaveTextContent('Reschedule request sent to admin for approval');
    expect(screen.queryByRole('heading', { name: 'Session moved' })).toBeNull();
  });

  test.each([
    ['SLOT_TAKEN', { status: 409, code: 'SLOT_TAKEN', message: 'That time is no longer available for this session. Please pick another slot.' }],
    ['a code-less 409 (an older koott-b)', { status: 409, message: 'That time is no longer available for this session. Please pick another slot.' }],
  ])('%s: the notice in the sheet with the nearest free time; the times are read again', async (_l, shape) => {
    api.rescheduleSession.mockRejectedValueOnce(apiError(shape));
    await open(base, 'reschedule');
    await pickFriday();
    const reads = mockSlots.mock.calls.length;
    await press('Move session');
    const notice = within(dialog()).getByRole('alert');
    expect(notice).toHaveTextContent('Oops! That slot was just booked');
    expect(notice).toHaveTextContent('Someone else booked Fri 11 Dec, 7:30 PM before you could finish.');
    expect(notice).toHaveTextContent('Fri 11 Dec · 8:30 PM');
    expect(within(dialog()).getByRole('button', { name: /^7:30 PM ?, just booked$/ })).toBeDisabled();
    expect(mockSlots.mock.calls.length).toBeGreaterThan(reads);
    api.rescheduleSession.mockResolvedValueOnce({ success: true, message: 'Session rescheduled successfully' });
    await press('Book 8:30 PM instead');
    await press('Move session');
    expect(api.rescheduleSession).toHaveBeenLastCalledWith('s1', { new_date: '2026-12-11', new_time: '20:30:00', psychologist_id: 'p1', reason: undefined });
    expect(screen.getByRole('heading', { name: 'Session moved' })).toBeInTheDocument();
  });

  test.each([
    ['package_3', 'individual'], ['couple_package_3', 'couple'],
    ['psychiatry_15', 'psychiatry_15'], ['psychiatry_30_package_3', 'psychiatry_30'],
    ['cs_init_child', 'cs_init_child'], ['cs_fu_1_family', 'cs_fu_1_family'],
    ['package_3', 'couple', 'couple'],
  ])('%s: its own free times (%s), and again when the time was taken', async (package_type, asked, session_type = base.session_type) => {
    api.rescheduleSession.mockRejectedValueOnce(apiError({ status: 409, code: 'SLOT_TAKEN', message: 'That time is no longer available for this session. Please pick another slot.' }));
    await open({ ...base, session_type, package: { package_type } }, 'reschedule');
    await pickFriday();
    const reads = mockSlots.mock.calls.length;
    await press('Move session');
    expect(screen.getByRole('heading', { name: 'Move to' })).toBeInTheDocument();
    expect(within(dialog()).getByRole('alert')).toHaveTextContent('Oops! That slot was just booked');
    expect(mockSlots.mock.calls.length).toBeGreaterThan(reads);
    mockSlots.mock.calls.forEach((call) => expect(call[3]).toBe(asked));
    expect(onClose).not.toHaveBeenCalled();
  });

  // India's clock decides: 10:00 there is exactly 24 hours after the test's now, wherever
  // the visitor is.
  test.each(['Asia/Kolkata', 'America/New_York', 'Pacific/Auckland'])('exactly 24 hours ahead, seen from %s: moved with no approval asked', async (zone) => {
    api.rescheduleSession.mockResolvedValue({ success: true, message: 'Session rescheduled successfully', data: {} });
    await open({ ...base, scheduled_date: '2026-12-09', scheduled_time: '10:00:00' }, 'reschedule', zone);
    await act(async () => { fireEvent.click(within(dialog()).getByRole('button', { name: /^Fri\s*11 December/ })); });
    await press('7:30 PM');
    await press('Move session');
    expect(api.rescheduleSession).toHaveBeenCalledWith('s1', { new_date: '2026-12-11', new_time: '19:30:00', psychologist_id: 'p1', reason: undefined });
    expect(screen.getByRole('heading', { name: 'Session moved' })).toBeInTheDocument();
  });

  test.each(['reschedule', 'cancel'])('one minute under 24 hours, seen from New York: %s says it is too close', async (kind) => {
    await open({ ...base, scheduled_date: '2026-12-09', scheduled_time: '09:59:00' }, kind, 'America/New_York');
    expect(screen.getByRole('heading', { name: /^It’s too close to/ })).toBeInTheDocument();
    expect(mockSlots).not.toHaveBeenCalled();
  });

  test('exactly 24 hours ahead with an older koott-b: its request to the admin is shown, no move is claimed', async () => {
    api.rescheduleSession.mockResolvedValue({ success: true, message: 'Reschedule request sent to admin for approval', data: {} });
    await open({ ...base, scheduled_date: '2026-12-09', scheduled_time: '10:00:00' }, 'reschedule');
    await pickFriday();
    await press('Move session');
    expect(within(dialog()).getByRole('status')).toHaveTextContent('Reschedule request sent to admin for approval');
    expect(screen.queryByRole('heading', { name: 'Session moved' })).toBeNull();
  });

  test('a 500 or no answer: the message here, the time kept, never the late step', async () => {
    api.rescheduleSession.mockRejectedValueOnce(apiError({ status: 500, message: 'Something went wrong on our side.' }));
    await open(base, 'reschedule');
    await pickFriday();
    await press('Move session');
    expect(within(dialog()).getByRole('alert')).toHaveTextContent('Something went wrong on our side.');
    expect(dialog()).toHaveTextContent('ToFri, 11 Dec, 7:30 PM');
    expect(within(dialog()).getByRole('button', { name: 'Move session' })).toBeEnabled();
    api.rescheduleSession.mockRejectedValueOnce(apiError({ status: 0, code: 'timeout', message: 'That took too long.' }));
    await press('Move session');
    expect(screen.getByRole('heading', { name: 'Move your session?' })).toBeInTheDocument();
    expect(within(dialog()).getByRole('alert')).toHaveTextContent('That took too long.');
  });

  test('koott-b says WITHIN_24H or THERAPIST_NO_LONGER_AVAILABLE: the late step with its words', async () => {
    api.rescheduleSession.mockRejectedValueOnce(apiError({ status: 409, code: 'THERAPIST_NO_LONGER_AVAILABLE', message: 'Meera is no longer taking sessions. Send a request or talk to us on WhatsApp.' }));
    await open(base, 'reschedule');
    await pickFriday();
    await press('Move session');
    expect(screen.getByRole('heading', { name: 'Change date & time' })).toBeInTheDocument();
    expect(within(dialog()).getByText('Meera is no longer taking sessions. Send a request or talk to us on WhatsApp.')).toBeInTheDocument();
  });
});

describe('change therapist', () => {
  const JOSEPH = { id: 'p6', first_name: 'Joseph', last_name: 'Kurian', name: 'Joseph Kurian', designation: 'Psychologist', price: 1100, experience_years: 4, languages: ['Malayalam', 'English', 'Tamil'] };
  const others = { data: { psychologists: [MEERA, JOSEPH] } };
  // Thursday 6:00 PM, the session's own time.
  const THU_1800 = { date: '2026-12-10', time: '18:00:00', startsAt: '2026-12-10T12:30:00.000Z', label: '6:00 PM' };
  const tab = (name) => act(async () => { fireEvent.click(within(dialog()).getByRole('tab', { name })); });
  const row = (name) => within(dialog()).getByRole('button', { name: new RegExp(`^${name}`) });
  const freeAtSix = (...ids) => mockSlots.mockImplementation(async (id, from) => (from === '2026-12-10' && ids.includes(id) ? { '2026-12-10': [THU_1800] } : { '2026-12-11': [FRI_1930, FRI_2030] }));

  test('free at the same time and at the same price: review at ₹0, Confirm change, and the new therapist', async () => {
    mockTherapists.mockResolvedValue(others);
    freeAtSix('p6');
    api.switchTherapist.mockResolvedValue({ success: true, message: "Your session is now with Joseph. You'll get the new joining link on WhatsApp and email." });
    await open(base, 'switch');
    expect(within(dialog()).getByText('You only pay the difference.')).toBeInTheDocument();
    expect(within(dialog()).getByRole('tab', { name: 'Free at 6:00 PM' })).toHaveAttribute('aria-selected', 'true');
    expect(row('Meera Nair')).toHaveTextContent('Now');
    expect(row('Joseph Kurian')).toHaveTextContent('Joseph KurianPsychologist4+ yrs, Malayalam and 2 moreSame price');
    await act(async () => { fireEvent.click(row('Joseph Kurian')); });
    expect(screen.getByRole('heading', { name: 'Review and pay' })).toBeInTheDocument();
    expect(dialog()).toHaveTextContent(/MeeraUntil now.*JosephFrom nowWhenThu, 10 Dec, 6:00 PMStays the same/);
    expect(dialog()).toHaveTextContent('1 session with Joseph₹1,100Already paid− ₹1,100To pay₹0');
    expect(api.switchTherapist).not.toHaveBeenCalled();
    await press('Confirm change');
    expect(api.switchTherapist).toHaveBeenCalledWith('s1', { psychologist_id: 'p6', new_date: '2026-12-10', new_time: '18:00:00' });
    expect(onChanged).toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Joseph is your therapist' })).toBeInTheDocument();
    expect(dialog()).toHaveTextContent('Same time, same plan');
    expect(dialog()).toHaveTextContent('Paid today₹0');
  });

  test('from Everyone, not free at that time: a time first, then the review', async () => {
    mockTherapists.mockResolvedValue(others);
    freeAtSix();
    api.switchTherapist.mockResolvedValue({ success: true });
    await open(base, 'switch');
    expect(within(dialog()).getByText('Nobody else is free at 6:00 PM.')).toBeInTheDocument();
    await tab('Everyone');
    await act(async () => { fireEvent.click(row('Joseph Kurian')); });
    expect(screen.getByRole('heading', { name: 'Choose a time with Joseph Kurian' })).toBeInTheDocument();
    await pickFriday();
    expect(dialog()).toHaveTextContent('Was Thu, 10 Dec, 6:00 PM');
    await press('Confirm change');
    expect(api.switchTherapist).toHaveBeenCalledWith('s1', { psychologist_id: 'p6', new_date: '2026-12-11', new_time: '19:30:00' });
    expect(dialog()).toHaveTextContent('Your new link is on its way');
    expect(dialog()).toHaveTextContent('DateFri, 11 DecWas Thu, 10 Dec');
  });

  test('one who costs more: the difference, and our team arranges it; nothing asks for money', async () => {
    mockTherapists.mockResolvedValue({ data: { psychologists: [MEERA, { ...JOSEPH, price: 1300 }] } });
    freeAtSix('p6');
    await open(base, 'switch');
    expect(row('Joseph Kurian')).toHaveTextContent('+ ₹200a session');
    await act(async () => { fireEvent.click(row('Joseph Kurian')); });
    expect(within(dialog()).getByText("Joseph's sessions cost more than you paid, so our team needs to arrange this switch.")).toBeInTheDocument();
    expect(dialog()).not.toHaveTextContent(/to pay|agree/i);
    await press('Send a request to our team');
    expect(api.requestSessionChange).toHaveBeenCalledWith('s1', 'switch');
    expect(api.switchTherapist).not.toHaveBeenCalled();
  });

  test('one who costs less: no sum that does not add up, and nothing promised back', async () => {
    mockTherapists.mockResolvedValue({ data: { psychologists: [MEERA, { ...JOSEPH, price: 900 }] } });
    freeAtSix('p6');
    await open(base, 'switch');
    expect(row('Joseph Kurian')).toHaveTextContent('No extra');
    await act(async () => { fireEvent.click(row('Joseph Kurian')); });
    expect(dialog().querySelectorAll('dl')[1]).toHaveTextContent(/^To pay₹0$/);
  });

  test('someone taking no bookings is not offered (story 2.4); one free only later is not asked about', async () => {
    mockTherapists.mockResolvedValue({ data: { psychologists: [MEERA, { ...JOSEPH, bookable: false }, { id: 'p7', name: 'Devi Pillai', designation: 'Psychiatrist', bookable: true }] } });
    mockOrder.mockResolvedValue({ data: { order: [{ id: 'p7', nextAvailableAt: '2026-12-20T04:30:00.000Z' }] } });
    await open(base, 'switch');
    expect(mockSlots).not.toHaveBeenCalled();
    await tab('Everyone');
    expect(within(dialog()).queryByText('Joseph Kurian')).toBeNull();
    expect(row('Devi Pillai')).toBeInTheDocument();
  });

  test('a tap on the one they have keeps them', async () => {
    mockTherapists.mockResolvedValue(others);
    await open(base, 'switch');
    await act(async () => { fireEvent.click(row('Meera Nair')); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  const toTimes = async (name) => { await tab('Everyone'); await act(async () => { fireEvent.click(row(name)); }); };

  test('with another therapist a consultation still asks for individual times', async () => {
    mockTherapists.mockResolvedValue(others);
    await open({ ...base, package: { package_type: 'psychiatry_15' } }, 'switch');
    await toTimes('Joseph Kurian');
    expect(mockSlots.mock.calls.at(-1)[3]).toBe('individual');
  });

  test('with another psychiatrist a consultation asks for its own 15 minutes', async () => {
    mockTherapists.mockResolvedValue({ data: { psychologists: [MEERA, { id: 'p7', first_name: 'Devi', last_name: 'Pillai', name: 'Devi Pillai', designation: 'Psychiatrist' }] } });
    await open({ ...base, package: { package_type: 'psychiatry_15' } }, 'switch');
    await toTimes('Devi Pillai');
    expect(mockSlots.mock.calls.at(-1)[3]).toBe('psychiatry_15');
  });

  test('a child\'s session asks the new therapist for its own length; a taken time stays in the sheet', async () => {
    mockTherapists.mockResolvedValue(others);
    api.switchTherapist.mockRejectedValueOnce(apiError({ status: 409, message: 'The new therapist is not free then — it overlaps another booking at 7:30 PM IST. Pick another time.' }));
    await open({ ...base, package: { package_type: 'cs_init_child' } }, 'switch');
    await toTimes('Joseph Kurian');
    await pickFriday();
    const reads = mockSlots.mock.calls.length;
    await press('Confirm change');
    expect(within(dialog()).getByRole('alert')).toHaveTextContent('Oops! That slot was just booked');
    expect(mockSlots.mock.calls.length).toBeGreaterThan(reads);
    mockSlots.mock.calls.forEach((call) => expect(call[3]).toBe('cs_init_child'));
  });

  test('koott-b says NEEDS_TEAM: the late step with koott-b\'s words', async () => {
    mockTherapists.mockResolvedValue(others);
    const words = "Joseph Kurian's sessions cost more than you paid, so our team needs to arrange this switch. Send a request or talk to us on WhatsApp.";
    api.switchTherapist.mockRejectedValue(apiError({ status: 409, code: 'NEEDS_TEAM', message: words }));
    await open(base, 'switch');
    await toTimes('Joseph Kurian');
    await pickFriday();
    await press('Confirm change');
    expect(screen.getByRole('heading', { name: 'Change therapist' })).toBeInTheDocument();
    expect(within(dialog()).getByText(words)).toBeInTheDocument();
    await press('Send a request to our team');
    expect(api.requestSessionChange).toHaveBeenCalledWith('s1', 'switch');
  });
});

describe('the page after a change', () => {
  test('on the session\'s own page View session only closes', async () => {
    mockPath = '/profile/sessions/s1';
    api.rescheduleSession.mockResolvedValue({ success: true, message: 'Session rescheduled successfully', data: {} });
    await open(base, 'reschedule');
    await pickFriday();
    await press('Move session');
    await press('View session');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockPush).not.toHaveBeenCalled();
  });
});
