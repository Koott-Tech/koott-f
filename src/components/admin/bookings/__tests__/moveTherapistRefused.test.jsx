/** @jest-environment jsdom */
/**
 * Story 5.5: koott-b refuses (409) to move a session to another therapist once it was paid out.
 * Everywhere staff can move one from Bookings (/admin and /operations share these forms: Transfer,
 * Edit booking, and Undo of a move), its message is shown and the form keeps what was chosen.
 * The API client is the real one; only fetch answers, with the story's own example.
 */
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';

const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));
jest.mock('../forms/FreeTimes', () => ({ __esModule: true, default: () => null, clearFreeTimesCache: jest.fn(), kindForPackageType: () => 'individual' }));
jest.mock('../forms/pickers', () => ({
  TherapistPicker: ({ label, value, onChange }) => (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}><option value="">-</option><option value="p1">Gauri</option><option value="p2">Hema</option></select>
  ),
  ClientPicker: () => null,
}));
const mockBooking = {
  id: 'session-1', client_id: 'c1', client: { id: 'c1', first_name: 'Made', last_name: 'Up' }, psychologist_id: 'p1', psychologist: { id: 'p1', first_name: 'Gauri', last_name: 'Rao' },
  scheduled_date: '2099-12-08', scheduled_time: '10:00:00', status: 'booked', session_type: 'individual', price: 1000,
};
jest.mock('../BookingDrawer', () => ({ loadBooking: jest.fn(async () => mockBooking), clearBookingCache: jest.fn() }));

const TransferForm = require('../forms/TransferForm').default;
const EditBookingForm = require('../forms/EditBookingForm').default;
const useBookingActions = require('../useBookingActions').default;

const WORDS = "This session was already paid out to Gauri Noshow, so its therapist can't be changed.";
const actions = { transferred: jest.fn(), editSaved: jest.fn() };
let sent;
let refusal;

beforeAll(() => {
  global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  Element.prototype.scrollIntoView = () => {};
  global.CSS = global.CSS || { escape: (s) => s };
});
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  sent = [];
  refusal = { success: false, message: WORDS, code: 'SESSION_PAID_OUT' };
  global.fetch = jest.fn(async (url, init) => {
    sent.push([init?.method, String(url), init?.body && JSON.parse(init.body)]);
    const text = JSON.stringify(refusal);
    return { ok: false, status: 409, statusText: 'Conflict', headers: new Headers({ 'content-type': 'application/json' }), json: async () => JSON.parse(text), text: async () => text };
  });
});
afterEach(() => jest.restoreAllMocks());

test('Transfer to another therapist', async () => {
  const onClose = jest.fn();
  render(<TransferForm isOpen booking={mockBooking} onClose={onClose} actions={actions} />);
  fireEvent.change(await screen.findByLabelText('New therapist'), { target: { value: 'p2' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Transfer' })); });
  expect(await screen.findByText(WORDS)).toBeTruthy();
  expect(sent.at(-1)).toEqual(['POST', expect.stringMatching(/\/admin\/sessions\/session-1\/transfer$/), expect.objectContaining({ new_psychologist_id: 'p2' })]);
  expect(screen.getByLabelText('New therapist').value).toBe('p2');
  expect(onClose).not.toHaveBeenCalled();
  expect(actions.transferred).not.toHaveBeenCalled();
});

test('Edit booking', async () => {
  const onClose = jest.fn();
  render(<EditBookingForm isOpen booking={mockBooking} onClose={onClose} actions={actions} />);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save changes' }).disabled).toBe(false));
  fireEvent.click(screen.getAllByRole('button', { name: 'Reassign' })[0]);
  fireEvent.change(await screen.findByLabelText('New therapist'), { target: { value: 'p2' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save changes' })); });
  expect(await screen.findByText(WORDS)).toBeTruthy();
  expect(sent.at(-1)).toEqual(['PUT', expect.stringMatching(/\/admin\/sessions\/session-1$/), expect.objectContaining({ psychologist_id: 'p2' })]);
  expect(screen.getByLabelText('New therapist').value).toBe('p2');
  expect(onClose).not.toHaveBeenCalled();
  expect(actions.editSaved).not.toHaveBeenCalled();
});

test.each([
  ['paid out meanwhile', { success: false, message: WORDS, code: 'SESSION_PAID_OUT' }],
  ['an amount set by hand went with the move', { success: false, message: 'This change cannot be undone here.', code: 'not_undoable' }],
])('Undo of a move: %s', async (_, answer) => {
  refusal = answer;
  const { result } = renderHook(() => useBookingActions({ role: 'admin' }));
  await act(async () => { result.current.editSaved(mockBooking, { ...mockBooking, psychologist_id: 'p2' }); });
  await waitFor(() => expect(mockToast.success).toHaveBeenCalled());
  const [, options] = mockToast.success.mock.calls.at(-1);
  await act(async () => { await options.actions[0].onClick(); });
  await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith('Couldn’t undo that.', { description: answer.message }));
  expect(sent.at(-1)).toEqual(['POST', expect.stringMatching(/\/admin\/sessions\/session-1\/revert$/), { field: 'psychologist_id', to: 'p1' }]);
});

test('Edit booking: a cancellation undone before saving puts the price back; a price typed in between stays', async () => {
  render(<EditBookingForm isOpen booking={mockBooking} onClose={jest.fn()} actions={actions} />);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save changes' }).disabled).toBe(false));
  const price = () => screen.getByLabelText('Price (₹)');
  // The list behind the Status button, as a browser's own select.
  const status = () => [...document.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.value === 'refund_request'));
  const pick = (value) => fireEvent.change(status(), { target: { value } });
  pick('cancelled');
  expect(price().value).toBe('0');
  pick('refund_request');
  pick('completed');
  expect(price().value).toBe('1000');
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save changes' })); });
  expect(sent.at(-1)[2].status).toBe('completed');
  expect(sent.at(-1)[2]).not.toHaveProperty('price');
  pick('cancelled');
  fireEvent.change(price(), { target: { value: '70' } });
  pick('completed');
  expect(price().value).toBe('70');
});
