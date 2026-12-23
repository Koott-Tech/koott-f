/** @jest-environment jsdom */
/**
 * What Edit booking and Reschedule really send (story 5.5): only what was changed, the status with
 * every date, and the status that was loaded. The API client is the real one; only fetch answers.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));
jest.mock('../forms/pickers', () => ({
  TherapistPicker: ({ label, value, onChange }) => (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}><option value="">-</option><option value="p1">Gauri</option><option value="p2">Hema</option></select>
  ),
  ClientPicker: () => null,
}));
const mockLoad = jest.fn();
jest.mock('../BookingDrawer', () => ({ loadBooking: (...a) => mockLoad(...a) }));
jest.mock('../forms/FreeTimes', () => ({
  __esModule: true,
  default: ({ onChange }) => <button type="button" onClick={() => onChange('11:30')}>Free 11:30</button>,
  clearFreeTimesCache: jest.fn(),
  kindForPackageType: () => 'individual',
}));
jest.mock('../forms/fields', () => ({
  ...jest.requireActual('../forms/fields'),
  DateField: ({ label, value, onChange }) => <input aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />,
  UploadField: ({ label, onChange }) => <button type="button" onClick={() => onChange({ url: 'https://files.example.test/r.png', name: 'r.png' })}>{label}</button>,
}));

const EditBookingForm = require('../forms/EditBookingForm').default;
const RescheduleForm = require('../forms/RescheduleForm').default;

// A row of the list: it has no notes, no payment ids and no original date.
const ROW = {
  id: 'session-1', client_id: 'c1', client: { id: 'c1', first_name: 'Made', last_name: 'Up' }, psychologist_id: 'p1', psychologist: { id: 'p1', first_name: 'Gauri', last_name: 'Noshow' },
  scheduled_date: '2099-12-08', scheduled_time: '10:00:00', status: 'no_show', session_type: 'individual', price: 1000,
};
const FULL = { ...ROW, original_scheduled_date: null, therapist_commission: 600, notes: 'Kept', payment: { payment_method: 'razorpay', transaction_id: 'T1', razorpay_order_id: null, razorpay_payment_id: null } };
const WORDS = 'Made-up: this session was changed meanwhile.';
const actions = { editSaved: jest.fn(), rescheduled: jest.fn() };
let sent;
let reply;

beforeAll(() => {
  global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  Element.prototype.scrollIntoView = () => {};
  global.CSS = global.CSS || { escape: (s) => s };
});
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  sent = [];
  reply = { status: 200, body: { success: true, data: { id: 'session-1' } } };
  mockLoad.mockResolvedValue(FULL);
  global.fetch = jest.fn(async (url, init) => {
    sent.push([init?.method, new URL(String(url), 'http://x').pathname.replace(/^\/api/, ''), init?.body && JSON.parse(init.body)]);
    const text = JSON.stringify(reply.body);
    return { ok: reply.status < 400, status: reply.status, statusText: '', headers: new Headers({ 'content-type': 'application/json' }), json: async () => JSON.parse(text), text: async () => text };
  });
});
afterEach(() => jest.restoreAllMocks());

const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name) => act(async () => { fireEvent.click(screen.getByRole('button', { name })); });
const changed = { status: 409, body: { success: false, message: WORDS, code: 'SESSION_CHANGED' } };

const PAID_OUT = { status: 409, body: { success: false, message: 'Made-up: already paid out.', code: 'SESSION_PAID_OUT' } };

describe('Edit booking', () => {
  describe('the full record comes in late', () => {
    // The list's row is older than the record: the session was cancelled in between, and paid online.
    const row = { ...ROW, status: 'booked' };
    const record = { ...FULL, status: 'cancelled', price: 0, therapist_commission: 900 };
    const later = () => { let done; mockLoad.mockReturnValueOnce(new Promise((r) => { done = r; })); return (value) => act(async () => { done(value); }); };
    const form = (props) => <EditBookingForm isOpen booking={row} onClose={jest.fn()} actions={actions} {...props} />;

    test('no box to type in before it; then only what is typed is sent', async () => {
      const arrive = later();
      render(form());
      expect(screen.queryByLabelText('Transaction ID')).toBeNull();
      expect(screen.getByRole('button', { name: 'Loading…' }).disabled).toBe(true);
      await arrive(record);
      expect(screen.getByLabelText('Transaction ID').value).toBe('T1');
      type('Booking notes (from checkout)', 'New note');
      await press('Save changes');
      expect(sent.map((s) => s[2])).toEqual([{ notes: 'New note' }]);
    });

    test('opened again: read again, and not filled from the last time', async () => {
      mockLoad.mockResolvedValueOnce({ ...FULL, status: 'booked', notes: 'Old' });
      const view = render(form());
      await screen.findByLabelText('Transaction ID');
      view.rerender(form({ isOpen: false }));
      const arrive = later();
      view.rerender(form());
      expect(screen.queryByLabelText('Transaction ID')).toBeNull();
      await arrive({ ...record, notes: 'Newer' });
      expect(screen.getByLabelText('Booking notes (from checkout)').value).toBe('Newer');
      type('Transaction ID', 'T2');
      await press('Save changes');
      expect(sent.map((s) => s[2])).toEqual([{ transaction_id: 'T2' }]);
    });
  });

  test('opened again right after a save: what was saved is in the box, not the copy kept for 30 seconds', async () => {
    mockLoad.mockImplementation(jest.requireActual('../BookingDrawer').loadBooking);
    let stored = { ...FULL, id: 'session-kept', notes: 'Kept' };
    global.fetch = jest.fn(async (url, init) => {
      if (init?.method === 'PUT') stored = { ...stored, ...JSON.parse(init.body) };
      const text = JSON.stringify({ success: true, data: init?.method === 'PUT' ? stored : { session: stored } });
      return { ok: true, status: 200, statusText: '', headers: new Headers({ 'content-type': 'application/json' }), json: async () => JSON.parse(text), text: async () => text };
    });
    const form = (isOpen) => <EditBookingForm isOpen={isOpen} booking={{ ...ROW, id: 'session-kept' }} onClose={jest.fn()} actions={actions} />;
    const view = render(form(true));
    await screen.findByLabelText('Booking notes (from checkout)');
    type('Booking notes (from checkout)', 'Kept, and more');
    await press('Save changes');
    view.rerender(form(false));
    view.rerender(form(true));
    expect((await screen.findByLabelText('Booking notes (from checkout)')).value).toBe('Kept, and more');
  });

  test('the record could not load: it says so, no box that looks empty, and it can be tried again', async () => {
    mockLoad.mockRejectedValueOnce(new Error('Made-up failure'));
    render(<EditBookingForm isOpen booking={ROW} onClose={jest.fn()} actions={actions} />);
    expect((await screen.findByRole('alert')).textContent).toContain('Couldn’t load this booking.');
    expect(screen.queryByLabelText('Booking notes (from checkout)')).toBeNull();
    expect(screen.getByRole('button', { name: 'Save changes' }).disabled).toBe(true);
    await press('Try again');
    expect(screen.getByLabelText('Booking notes (from checkout)').value).toBe('Kept');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('button', { name: 'Save changes' }).disabled).toBe(false);
  });

  test('a reload that comes in after the form was opened for the next booking changes nothing there', async () => {
    const form = (id, isOpen = true) => <EditBookingForm isOpen={isOpen} booking={{ ...ROW, id }} onClose={jest.fn()} actions={actions} />;
    mockLoad.mockImplementation(async (id) => ({ ...FULL, id, notes: `Of ${id}` }));
    const view = render(form('first'));
    await screen.findByLabelText('Transaction ID');
    type('Transaction ID', 'T2');
    reply = changed;
    await press('Save changes');
    let arrive;
    mockLoad.mockReturnValueOnce(new Promise((r) => { arrive = r; }));
    await press('Reload the session');
    view.rerender(form('first', false));
    view.rerender(form('second'));
    await waitFor(() => expect(screen.getByLabelText('Booking notes (from checkout)').value).toBe('Of second'));
    type('Booking notes (from checkout)', 'Typed for the second');
    await act(async () => { arrive({ ...FULL, id: 'first', notes: 'Of first' }); });
    expect(screen.getByLabelText('Booking notes (from checkout)').value).toBe('Typed for the second');
  });

  test('another booking put in place of an open one starts anew: what was typed for the first is not sent to it', async () => {
    mockLoad.mockImplementation(async (id) => ({ ...FULL, id, notes: `Of ${id}` }));
    const form = (id) => <EditBookingForm isOpen booking={{ ...ROW, id }} onClose={jest.fn()} actions={actions} />;
    const view = render(form('first'));
    await screen.findByLabelText('Transaction ID');
    type('Transaction ID', 'Typed for the first');
    view.rerender(form('second'));
    await waitFor(() => expect(screen.getByLabelText('Booking notes (from checkout)').value).toBe('Of second'));
    expect(screen.getByLabelText('Transaction ID').value).toBe('T1');
    await press('Save changes');
    expect(sent).toEqual([]);
  });

  const open = async () => {
    const onClose = jest.fn();
    render(<EditBookingForm isOpen booking={ROW} onClose={onClose} actions={actions} />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save changes' }).disabled).toBe(false));
    return onClose;
  };

  test('a no-show with a corrected date: its status and the time, no original date', async () => {
    await open();
    type('Date', '2099-12-09');
    await press('Save changes');
    expect(sent).toEqual([['PUT', '/admin/sessions/session-1', { scheduled_date: '2099-12-09', scheduled_time: '10:00', status: 'no_show', status_was: 'no_show' }]]);
  });

  test('a booked session moved for the first time: the date it had goes along', async () => {
    mockLoad.mockResolvedValue({ ...FULL, status: 'booked' });
    await open();
    type('Date', '2099-12-09');
    await press('Save changes');
    expect(sent[0][2]).toEqual({ scheduled_date: '2099-12-09', scheduled_time: '10:00', status: 'booked', status_was: 'booked', original_scheduled_date: '2099-12-08' });
  });

  test('already paid out: koott-b’s words, the form stays open with what was typed, no reload', async () => {
    const onClose = await open();
    type('Date', '2099-12-09');
    reply = PAID_OUT;
    await press('Save changes');
    expect(screen.getByText('Made-up: already paid out.')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Date').value).toBe('2099-12-09');
    expect(screen.queryByRole('button', { name: 'Reload the session' })).toBeNull();
  });

  test('the full record loaded at the second try: only what was typed is sent', async () => {
    mockLoad.mockRejectedValueOnce(new Error('down'));
    render(<EditBookingForm isOpen booking={ROW} onClose={jest.fn()} actions={actions} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    await screen.findByLabelText('Transaction ID');
    type('Date', '2099-12-09');
    type('Transaction ID', 'T9');
    await press('Save changes');
    expect(sent[0][2]).toEqual({ scheduled_date: '2099-12-09', scheduled_time: '10:00', status: 'no_show', status_was: 'no_show', transaction_id: 'T9' });
  });

  test('nothing changed: nothing sent, the form closes and says nothing', async () => {
    const onClose = await open();
    await press('Save changes');
    expect(sent).toEqual([]);
    expect(onClose).toHaveBeenCalled();
    expect(actions.editSaved).not.toHaveBeenCalled();
    expect(mockToast.success).not.toHaveBeenCalled();
  });

  test('changed by somebody else meanwhile: koott-b’s words, and the session as it is now', async () => {
    const onClose = await open();
    type('Commission (₹)', '700');
    reply = changed;
    await press('Save changes');
    expect(screen.getByText(WORDS)).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    mockLoad.mockResolvedValue({ ...FULL, status: 'completed', notes: 'Newer' });
    await press('Reload the session');
    expect(mockLoad).toHaveBeenLastCalledWith('session-1', true);
    expect(screen.queryByText(WORDS)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reload the session' })).toBeNull();
    expect(screen.getByLabelText('Commission (₹)').value).toBe('600');
    expect(screen.getByDisplayValue('Newer')).toBeTruthy();
  });

  test('another therapist, and the amount in the box was cleared: said after saving', async () => {
    await open();
    fireEvent.click(screen.getAllByRole('button', { name: 'Reassign' })[0]);
    fireEvent.change(await screen.findByLabelText('New therapist'), { target: { value: 'p2' } });
    reply = { status: 200, body: { success: true, data: { id: 'session-1', psychologist_id: 'p2', therapist_commission: null } } };
    await press('Save changes');
    expect(sent[0][2]).toEqual({ psychologist_id: 'p2', notify_doctor: true });
    expect(mockToast.info).toHaveBeenCalledWith('The therapist’s amount was ₹600 in the form. It is now worked out from the new therapist’s rate.');
  });
});

describe('Reschedule', () => {
  const fill = async (booking) => {
    render(<RescheduleForm isOpen booking={booking} onClose={jest.fn()} actions={actions} />);
    type('New date', '2099-12-20');
    fireEvent.click(await screen.findByRole('button', { name: 'Free 11:30' }));
  };

  test('a no-show brought back with a fee: the date, the time, rescheduled, the reason, the fee, and the status it had', async () => {
    await fill(ROW);
    type('Amount (₹)', '500');
    fireEvent.click(screen.getByRole('button', { name: 'Payment screenshot' }));
    await press('Reschedule');
    expect(sent).toEqual([['PUT', '/admin/sessions/session-1', {
      scheduled_date: '2099-12-20', scheduled_time: '11:30:00', status: 'rescheduled', status_was: 'no_show', reason: 'Admin rescheduled',
      noshow_fee_amount: 500, noshow_fee_method: 'cash', noshow_fee_receipt_url: 'https://files.example.test/r.png',
    }]]);
  });

  test('already paid out: koott-b’s words, no reload', async () => {
    await fill(ROW);
    reply = PAID_OUT;
    await press('Reschedule');
    expect(screen.getByText('Made-up: already paid out.')).toBeTruthy();
    expect(screen.getByLabelText('New date').value).toBe('2099-12-20');
    expect(screen.queryByRole('button', { name: 'Reload the session' })).toBeNull();
  });

  test('cancelled by somebody else meanwhile: said, and after a reload the form shows it and keeps the new time', async () => {
    await fill({ ...ROW, status: 'booked' });
    reply = changed;
    await press('Reschedule');
    expect(sent[0][2]).toMatchObject({ status_was: 'booked' });
    expect(screen.getByText(WORDS)).toBeTruthy();
    mockLoad.mockResolvedValue({ ...FULL, status: 'cancelled' });
    await press('Reload the session');
    expect(screen.queryByText(WORDS)).toBeNull();
    expect(screen.getByText('Status now').nextSibling.textContent).toBe('Cancelled');
    expect(screen.getByLabelText('New date').value).toBe('2099-12-20');
    reply = { status: 200, body: { success: true, data: {} } };
    await press('Reschedule');
    expect(sent.at(-1)[2]).toMatchObject({ scheduled_date: '2099-12-20', scheduled_time: '11:30:00', status_was: 'cancelled' });
  });
});
