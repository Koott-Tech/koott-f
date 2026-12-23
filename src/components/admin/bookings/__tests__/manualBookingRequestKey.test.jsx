/** @jest-environment jsdom */
/**
 * Story 12.1-F, item 3, and story 5.3: New booking and Add record send one `request_key`
 * per opened form to whichever of the four calls: the same key on every submit and retry of that form,
 * a new one after a success or when the form opens again. A repeat answered with
 * `duplicate_submission: true` is shown as booked. REQUEST_KEY_INVALID makes a new
 * key; REQUEST_ALREADY_USED / REQUEST_IN_PROGRESS show koott-b's message.
 *
 * FormDrawer is replaced by a stand-in that hands this test its onSubmit / onSaved,
 * so the test drives the form's own submit as the drawer would.
 */
import { act, render } from '@testing-library/react';
import { ApiError } from '@/lib/api/errors';

let drawer;
jest.mock('../../../../components/admin/kit', () => ({
  FormDrawer: (props) => { drawer = props; return null; },
}));
jest.mock('../../../../lib/api/staff', () => ({
  adminApi: {
    createManualBooking: jest.fn(),
    createManualPackageBooking: jest.fn(),
    createRecordOnlyBooking: jest.fn(),
    createRecordOnlyPackage: jest.fn(),
    createUser: jest.fn(),
  },
}));
jest.mock('../useTherapistOptions', () => ({ useTherapistList: () => ({ options: [] }) }));
jest.mock('../forms/FreeTimes', () => ({ __esModule: true, default: () => null, clearFreeTimesCache: jest.fn(), kindForPackageType: () => 'individual' }));

const { adminApi } = require('../../../../lib/api/staff');
const ManualBookingForm = require('../forms/ManualBookingForm').default;
const { manualInitialValues } = require('../forms/manualBooking');

const VALUES = {
  ...manualInitialValues('2026-12-07'),
  client_id: 'c1',
  psychologist_id: 'p1',
  amount: '1500',
  date: '2099-01-01',
  time: '10:00',
  receipt: { url: 'r', name: 'r.png' },
};
const BOOKED = { success: true, message: 'Manual booking created successfully', data: { id: 's-1' } };
const KEY = /^[A-Za-z0-9._:-]{8,128}$/;

const actions = { created: jest.fn() };
const keyOf = (call) => adminApi.createManualBooking.mock.calls[call][0].request_key;
// As the drawer would: each submit settles (and React re-renders) before the next.
async function submit(v = VALUES) {
  let out;
  await act(async () => { out = drawer.onSubmit(v); await out.catch(() => {}); });
  return out;
}
const saved = (result) => act(() => { drawer.onSaved(result, VALUES); });

function openForm(props = {}) {
  return render(<ManualBookingForm isOpen onClose={jest.fn()} actions={actions} {...props} />);
}

beforeEach(() => { jest.clearAllMocks(); drawer = null; });

test('every submit and retry of one opened form sends the same request_key', async () => {
  openForm();
  adminApi.createManualBooking
    .mockRejectedValueOnce(new ApiError('Network down', { status: 0, code: 'network' }))
    .mockResolvedValueOnce(BOOKED);
  await expect(submit()).rejects.toThrow('Network down');
  await expect(submit()).resolves.toEqual({ id: 's-1' });
  expect(adminApi.createManualBooking).toHaveBeenCalledTimes(2);
  expect(keyOf(0)).toMatch(KEY);
  expect(keyOf(1)).toBe(keyOf(0));
  // The rest of the body is today's.
  expect(adminApi.createManualBooking.mock.calls[0][0]).toMatchObject({ client_id: 'c1', psychologist_id: 'p1', amount: 1500, scheduled_date: '2099-01-01' });
});

test('a new key after a success', async () => {
  openForm();
  adminApi.createManualBooking.mockResolvedValue(BOOKED);
  const result = await submit();
  saved(result);
  await submit();
  expect(keyOf(0)).toMatch(KEY);
  expect(keyOf(1)).toMatch(KEY);
  expect(keyOf(1)).not.toBe(keyOf(0));
});

test('a new key when the form is opened again', async () => {
  const view = openForm();
  adminApi.createManualBooking.mockRejectedValue(new ApiError('Slot taken', { status: 409 }));
  await expect(submit()).rejects.toThrow();
  view.rerender(<ManualBookingForm isOpen={false} onClose={jest.fn()} actions={actions} />);
  view.rerender(<ManualBookingForm isOpen onClose={jest.fn()} actions={actions} />);
  await expect(submit()).rejects.toThrow();
  expect(keyOf(1)).not.toBe(keyOf(0));
});

test('a repeat answered duplicate_submission: true is shown as booked (the first booking)', async () => {
  openForm();
  adminApi.createManualBooking.mockResolvedValue({ ...BOOKED, duplicate_submission: true });
  await expect(submit()).resolves.toEqual({ id: 's-1' });
  saved({ id: 's-1' });
  expect(actions.created).toHaveBeenCalledWith('newBooking');
});

test('REQUEST_KEY_INVALID: the message, and the next submit carries a new key', async () => {
  openForm();
  const message = "This form couldn't be sent. Close it, open it again and retry.";
  adminApi.createManualBooking
    .mockRejectedValueOnce(new ApiError(message, { status: 400, code: 'REQUEST_KEY_INVALID' }))
    .mockResolvedValueOnce(BOOKED);
  await expect(submit()).rejects.toThrow(message);
  await submit();
  expect(keyOf(1)).toMatch(KEY);
  expect(keyOf(1)).not.toBe(keyOf(0));
});

test.each([
  ['REQUEST_ALREADY_USED', 'This form was already used for a booking. Open a new form to book again.'],
  ['REQUEST_IN_PROGRESS', 'This booking is still being created. Check the bookings list before trying again.'],
])('%s: koott-b\'s message is shown; the key stays', async (code, message) => {
  openForm();
  adminApi.createManualBooking.mockRejectedValue(new ApiError(message, { status: 409, code }));
  await expect(submit()).rejects.toThrow(message);
  await expect(submit()).rejects.toThrow(message);
  expect(keyOf(1)).toBe(keyOf(0));
});

test('the exact-duplicate 409 is unchanged: its message, as before', async () => {
  openForm();
  adminApi.createManualBooking.mockRejectedValue(new ApiError('A session already exists for this client at that time.', { status: 409 }));
  await expect(submit()).rejects.toThrow('A session already exists for this client at that time.');
});

const PACKAGE = { ...VALUES, session_type: 'package_3', schedule_all: true, schedules: [
  { date: '2099-01-01', time: '10:00' }, { date: '2099-01-08', time: '10:00' }, { date: '2099-01-15', time: '10:00' },
] };
const RECORDS = { ...VALUES, session_type: 'package_3', record_total: '3', records: [{ date: '2026-12-01', time: '10:00', status: 'completed' }] };

// Story 5.3, criterion 12: the other three calls carry it as /bookings/manual does.
describe.each([
  ['a whole package', 'createManualPackageBooking', false, PACKAGE],
  ['a record of one session', 'createRecordOnlyBooking', true, { ...VALUES, status: 'completed' }],
  ['a record of a package', 'createRecordOnlyPackage', true, RECORDS],
])('%s', (_name, call, recordOnly, values) => {
  const sentKeys = () => adminApi[call].mock.calls.map(([body]) => body.request_key);

  test('sent again after a lost answer: the same key, and the first result is shown as saved', async () => {
    openForm({ recordOnly });
    adminApi[call]
      .mockRejectedValueOnce(new ApiError('Network down', { status: 0, code: 'network' }))
      .mockResolvedValueOnce({ ...BOOKED, duplicate_submission: true });
    await expect(submit(values)).rejects.toThrow('Network down');
    await expect(submit(values)).resolves.toEqual({ id: 's-1' });
    expect(sentKeys()[0]).toMatch(KEY);
    expect(sentKeys()[1]).toBe(sentKeys()[0]);
    expect(adminApi.createManualBooking).not.toHaveBeenCalled();
  });

  test('a new key after a success, and after a key koott-b cannot read', async () => {
    openForm({ recordOnly });
    adminApi[call].mockResolvedValueOnce(BOOKED);
    saved(await submit(values));
    adminApi[call].mockRejectedValueOnce(new ApiError('Open it again.', { status: 400, code: 'REQUEST_KEY_INVALID' })).mockResolvedValueOnce(BOOKED);
    await expect(submit(values)).rejects.toThrow('Open it again.');
    await submit(values);
    expect(new Set(sentKeys()).size).toBe(3);
  });
});
