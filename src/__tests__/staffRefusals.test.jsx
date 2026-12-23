/** @jest-environment jsdom */
/**
 * Story 5.8: koott-b refuses a staff change of a session with a 409, a message of its own and
 * a code. Wherever staff press, they read that message, what they typed stays, and when
 * somebody else changed the session (SESSION_CHANGED) the list is read again. Each row below
 * drives the real page or form; only fetch, the pickers and the messages are replaced. Everyone
 * is made up. Changing a status on the finance pages reads again with story 5.5.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockSaid = jest.fn(); // every message the pages show
jest.mock('../components/board/base/toast/toast.tsx', () => ({
  toast: Object.assign(jest.fn(), { success: jest.fn(), info: jest.fn(), error: (title, more) => mockSaid(`${title} ${more?.description || ''}`) }),
  Toaster: () => null,
}));
const mockNotify = { showError: (m) => mockSaid(m), showSuccess: jest.fn(), showWarning: jest.fn() };
jest.mock('../contexts/NotificationContext', () => ({ useNotification: () => mockNotify }));
const mockAuth = { user: { id: 't-1', role: 'psychologist' }, isAuthenticated: () => true, hasRole: () => true };
jest.mock('../contexts/AuthContext.js', () => ({ useAuth: () => mockAuth }));
jest.mock('../components/board/base/date-picker/date-picker.tsx', () => ({
  DatePicker: ({ 'aria-label': label, value, onChange }) => (
    <input aria-label={label} value={value ? value.toString() : ''} onChange={(e) => onChange(e.target.value)} />
  ),
}));
jest.mock('../components/admin/bookings/forms/pickers', () => ({
  TherapistPicker: ({ label = 'Therapist', value, onChange }) => <input aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />,
  ClientPicker: () => null,
}));
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }), usePathname: () => '/', useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}));

import BookingForms from '../components/admin/bookings/BookingForms';
import { clearFreeTimesCache } from '../components/admin/bookings/forms/FreeTimes';
import useBookingActions from '../components/admin/bookings/useBookingActions';
import TherapistAssessments from '../app/psychologist/assessments/page';
import TherapistSessions from '../app/psychologist/sessions/page';
import FinanceSessions from '../app/finance/sessions/page';

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
globalThis.CSS ??= { escape: (s) => String(s) };

const DAY = '2099-01-05';
const SESSION = {
  id: 's-1', client_id: 'c-1', psychologist_id: 't-1', status: 'booked', price: 1000, session_type: 'individual', session_minutes: 50,
  client: { id: 'c-1', first_name: 'Test', last_name: 'Client' }, psychologist: { id: 't-1', first_name: 'Test', last_name: 'Therapist' },
  scheduled_date: '2026-12-10', scheduled_time: '10:00:00', created_at: '2026-12-01T04:00:00.000Z', package_id: 'k-1', package: { id: 'k-1', package_type: 'package_3', session_count: 3 },
};
const ASSESSMENT = { ...SESSION, session_type: 'assessment', assessment_id: 'a-1', session_number: 1, package_id: null, package: null };

// What koott-b has about the client: the completion form opens filled in with it (story 5.2).
const FILLED = {
  sex: 'Female', age_group: '25-34', location: 'Kochi',
  intake: {
    condition: 'Trouble sleeping', concern_duration: '3-6 months', therapy_trigger: 'A new job', therapy_awareness: 'Somewhat aware',
    tried_therapy_before: 'No', therapy_hesitation: 'Being judged', client_opening_statement: 'I am always tired',
  },
};
let refusal;
let sent;
let session;
const answer = (status, body) => ({
  ok: status < 400, status, headers: new Headers({ 'content-type': 'application/json' }), json: async () => body, text: async () => JSON.stringify(body), clone() { return this; },
});
beforeEach(() => {
  jest.useFakeTimers({ now: Date.parse('2026-12-10T10:20:00+05:30'), doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'queueMicrotask', 'nextTick', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
  mockSaid.mockClear();
  clearFreeTimesCache();
  sent = [];
  session = SESSION;
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'log').mockImplementation(() => {});
  Element.prototype.scrollIntoView = jest.fn();
  window.confirm = () => true;
  global.fetch = jest.fn(async (input, init = {}) => {
    const path = new URL(String(input), 'http://localhost').pathname.replace(/^\/api/, '');
    const method = init.method || 'GET';
    sent.push(`${method} ${path}`);
    if (method !== 'GET') return answer(409, { success: false, ...refusal });
    if (path.endsWith('/availability')) return answer(200, { success: true, data: { availability: [{ date: DAY, available_slots: ['9:00 AM', '10:00 AM'] }], sessionMinutes: 50 } });
    if (path.endsWith('/completion-prefill')) return answer(200, { success: true, data: { session_id: session.id, client: FILLED, previous: { session_id: 's-0', date: '2026-12-03', intake: FILLED.intake } } });
    return answer(200, { success: true, data: { sessions: [session], pagination: { total: 1 } } });
  });
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

let actions;
const reload = jest.fn();
beforeEach(() => reload.mockClear());
const keep = (now) => { actions = now; };
function Bookings({ onActions }) {
  const now = useBookingActions({ role: 'admin', onReload: reload });
  onActions(now);
  return <BookingForms actions={now} />;
}
const click = async (name) => { const found = await screen.findAllByRole('button', { name }); await act(async () => { fireEvent.click(found.at(-1)); }); };
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const openForm = async (kind) => { render(<Bookings onActions={keep} />); await act(async () => { actions[kind](SESSION); }); };
const run = async (action, ...args) => { render(<Bookings onActions={keep} />); await act(async () => { await actions[action](SESSION, ...args)?.catch?.(() => {}); }); };
const menu = async (name) => {
  const more = (await screen.findAllByRole('button', { name: 'More actions' })).at(-1);
  await act(async () => { fireEvent.pointerDown(more, { button: 0 }); fireEvent.click(more); });
  await act(async () => { fireEvent.click(await screen.findByRole('menuitem', { name })); });
};
const inBookings = () => reload.mock.calls.length;
const reads = (path) => () => sent.filter((r) => r === `GET ${path}`).length;

/** [where, what staff do, what they typed and is still there, how often the list was read] */
const PLACES = [
  ['Transfer', async () => {
    await openForm('transfer');
    type('New therapist', 't-2');
    type('Length (minutes)', '45');
    await click('Transfer');
    return () => { expect(screen.getByLabelText('New therapist')).toHaveValue('t-2'); expect(screen.getByLabelText('Length (minutes)')).toHaveValue(45); };
  }, inBookings],
  ['Reschedule', async () => {
    await openForm('reschedule');
    type('New date', DAY);
    await click('10:00 AM');
    await click('Reschedule');
    return () => expect(screen.getByLabelText('New date')).toHaveValue(DAY);
  }, inBookings],
  ['Book next', async () => {
    await openForm('bookNext');
    type('Date', DAY);
    await click('10:00 AM');
    await click('Book next session');
    return () => expect(screen.getByLabelText('Date')).toHaveValue(DAY);
  }, inBookings],
  ['Mark complete', async () => {
    await openForm('markComplete');
    fireEvent.change(document.querySelectorAll('textarea')[0], { target: { value: 'Went well' } });
    await click('Complete session');
    return () => expect(document.querySelectorAll('textarea')[0]).toHaveValue('Went well');
  }, inBookings],
  ['No-show', () => run('markNoShow', 'client'), inBookings],
  ['On hold', () => run('putOnHold'), inBookings],
  ['Cancel and refund', () => run('cancelRefund'), inBookings],
  ['Delete', () => run('deleteBooking'), inBookings],
  ['Finance: delete', async () => {
    render(<FinanceSessions />);
    await menu(/Delete/);
    await click('Delete');
  }, reads('/finance/sessions')],
  ['Finance: cancel and refund', async () => {
    render(<FinanceSessions />);
    await menu(/Cancel & Refund/i);
    await click(/Cancel & Refund|Yes/i);
  }, reads('/finance/sessions')],
  ['Therapist: no-show', async () => {
    render(<TherapistSessions />);
    await menu(/no show/i);
    return () => expect(screen.getAllByText('Test Client').length).toBeGreaterThan(0); // the list is still there
  }, reads('/psychologists/sessions')],
];

const CODES = ['ALREADY_REFUNDED', 'REFUND_OPEN', 'NO_PLACE', 'PACKAGE_REFUNDED', 'SLOT_TAKEN', 'SESSION_CHANGED'];

describe.each(PLACES)('%s', (_place, press, timesRead) => {
  test.each(CODES)('%s: koott-b’s words, what was typed, and the list', async (code) => {
    const message = `koott-b says ${code}.`;
    refusal = { code, message };
    const stays = await press();
    await waitFor(() => expect(mockSaid.mock.calls.flat().join(' ') + document.body.textContent).toContain(message));
    const before = timesRead === inBookings ? 0 : 1;
    if (code === 'SESSION_CHANGED') await waitFor(() => expect(timesRead()).toBe(before + 1));
    else expect(timesRead()).toBe(before);
    stays?.();
  });
});

describe.each([
  ['Therapist: a session finished', TherapistSessions, SESSION],
  ['Therapist: an assessment session finished', TherapistAssessments, ASSESSMENT],
])('%s', (_place, Page, row) => {
  test.each(CODES)('%s: the form and the report typed in it stay', async (code) => {
    session = row;
    refusal = { code, message: `koott-b says ${code}.` };
    render(<Page />);
    await act(async () => {});
    await openCompletion();
    const report = screen.getByLabelText(/^(To Operation|Message to operation)/); // the only one still to fill in
    fireEvent.change(report, { target: { value: 'Three pages of notes' } });
    await click('Complete Session');
    await waitFor(() => expect(document.getElementById('session-completion-form').closest('[role="dialog"]')).toHaveTextContent(refusal.message)); // in the window itself
    expect(report).toBeInTheDocument();
    expect(report).toHaveValue('Three pages of notes');
    expect(reads('/psychologists/sessions')()).toBe(code === 'SESSION_CHANGED' ? 2 : 1);
  });
});
async function openCompletion() {
  const direct = screen.queryAllByRole('button', { name: 'Finish' });
  if (direct.length) await act(async () => { fireEvent.click(direct[0]); });
  else await menu('Complete Session');
  await waitFor(() => expect(document.getElementById('session-completion-form')).not.toBeNull());
}
