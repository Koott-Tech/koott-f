/** @jest-environment jsdom */
/**
 * Story 5.3, the admin screens: Book next with a picked length, a couple package in Edit, a new
 * client in Add record, a date that has passed, the emergency contact. The real forms; only
 * fetch is replaced (and the date and people pickers, by plain fields). Everyone is made up.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.CSS ??= { escape: (s) => String(s) };
jest.mock('../../../board/base/date-picker/date-picker.tsx', () => ({
  DatePicker: ({ 'aria-label': label, value, minValue, onChange }) => (
    <input aria-label={label} data-min={minValue ? minValue.toString() : ''} value={value ? value.toString() : ''} onChange={(e) => onChange(e.target.value)} />
  ),
}));
jest.mock('../forms/pickers', () => ({
  TherapistPicker: ({ label = 'Therapist', value, onChange }) => <input aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />,
  ClientPicker: ({ value, initial, onChange }) => (
    <input aria-label="Client id" data-label={initial?.label ?? ''} value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}));
jest.mock('../../../../contexts/NotificationContext', () => ({ useNotification: () => ({ showError: jest.fn(), showSuccess: jest.fn(), showWarning: jest.fn() }) }));

import AdminEditSessionModal from '../../../staff/AdminEditSessionModal';
import BookNextForm from '../forms/BookNextForm';
import EditBookingForm from '../forms/EditBookingForm';
import ManualBookingForm from '../forms/ManualBookingForm';
import RescheduleForm from '../forms/RescheduleForm';
import { clearFreeTimesCache } from '../forms/FreeTimes';
import { manualInitialValues, packageUpfrontBody, singleBookingBody } from '../forms/manualBooking';
import { isPastStart } from '../forms/formUtils';

let sent;
let refusal; // { path, status, code, message, … } for the next write to that path
let details;
const answer = (status, body) => ({
  ok: status < 400, status, headers: new Headers({ 'content-type': 'application/json' }),
  json: async () => body, text: async () => JSON.stringify(body), clone() { return this; },
});
beforeEach(() => {
  sent = [];
  refusal = null;
  details = null;
  jest.clearAllMocks();
  clearFreeTimesCache();
  Element.prototype.scrollIntoView = jest.fn();
  global.fetch = jest.fn(async (input, init = {}) => {
    const url = new URL(String(input), 'http://localhost');
    const path = url.pathname.replace(/^\/api/, '');
    const method = init.method || 'GET';
    sent.push({ method, path, body: init.body ? JSON.parse(init.body) : null });
    if (path.endsWith('/availability')) {
      return answer(200, { success: true, data: { availability: [{ date: url.searchParams.get('startDate'), available_slots: ['10:00 AM'] }], sessionMinutes: 50 } });
    }
    if (method !== 'GET' && refusal?.path === path) {
      const { path: _p, status, ...body } = refusal;
      refusal = null;
      return answer(status, { success: false, ...body });
    }
    if (method === 'GET' && details && path === `/admin/sessions/${details.id}`) return answer(200, { success: true, data: { session: details } });
    if (path === '/admin/users') return answer(201, { success: true, data: { user: { id: 'u-9', profile: { id: 'c-9' } } } });
    return answer(200, { success: true, data: method === 'GET' ? [] : { id: 's-new' } });
  });
});

let count = 0;
const booking = (more = {}) => ({
  id: `d-${count += 1}`, client_id: 'c-1', psychologist_id: 't-1', status: 'booked', price: 1000,
  client: { first_name: 'Test', last_name: 'Client' }, psychologist: { first_name: 'Test', last_name: 'Therapist' },
  scheduled_date: '2099-01-01', scheduled_time: '10:00:00', session_type: 'individual', session_count: 1, ...more,
});
const inPackage = (more) => booking({ package_id: 'k-1', package: { id: 'k-1', package_type: 'package_3', session_count: 3 }, session_minutes: 50, ...more });
const actions = { rescheduled: jest.fn(), bookedNext: jest.fn(), editSaved: jest.fn(), created: jest.fn(), refused: jest.fn() };
const show = (Form, b, more = {}) => render(<Form isOpen booking={b} onClose={jest.fn()} actions={actions} {...more} />);
const type = (name, value) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
const press = (name) => fireEvent.click(screen.getByRole('button', { name }));
const writes = () => sent.filter((r) => r.method !== 'GET');
/** A SelectField: open it, take an option. */
const choose = async (name, option) => {
  fireEvent.click(screen.getByRole('button', { name }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
};
const pickTime = async (h, m, ap) => {
  await choose(/Hour$/, h);
  await choose(/Minute$/, m);
  await choose(/AM or PM$/, ap);
};
const NOTHING_SENT = /This is in the past\. No email, WhatsApp or calendar event will be sent/;

test('Book next: 80 picked is the length sent; nothing picked is the package’s', async () => {
  const first = show(BookNextForm, inPackage());
  fireEvent.click(screen.getByRole('radio', { name: '80' }));
  type('Date', '2099-01-05');
  fireEvent.click(await screen.findByRole('button', { name: '10:00 AM' }));
  press('Book next session');
  await waitFor(() => expect(writes()).toHaveLength(1));
  expect(writes()[0].body).toMatchObject({ duration_minutes: 80, scheduled_date: '2099-01-05' });
  first.unmount();

  show(BookNextForm, inPackage());
  type('Date', '2099-01-05');
  fireEvent.click(await screen.findByRole('button', { name: '10:00 AM' }));
  press('Book next session');
  await waitFor(() => expect(writes()).toHaveLength(2));
  expect(writes()[1].body.duration_minutes).toBeUndefined();
});

describe('Book next for a package sold without a plan', () => {
  const PATH = '/admin/bookings/book-package-next-session';
  const alone = (more) => booking({ session_type: 'package', session_count: 7, package_session_number: 1, session_minutes: 50, next_session_minutes: 50, ...more });
  const send = async (n) => { press('Book next session'); await waitFor(() => expect(writes()).toHaveLength(n)); };
  const fill = async () => { type('Date', '2099-01-05'); fireEvent.click(await screen.findByRole('button', { name: '10:00 AM' })); };
  const others = [{ session_id: 'd-old', scheduled_date: '2026-11-12', scheduled_time: '16:00:00', status: 'completed' }];
  const box = () => screen.queryByRole('checkbox', { name: 'This is a package of its own' });

  test('the session is sent, and no package', async () => {
    const b = alone();
    show(BookNextForm, b);
    expect(screen.getByText('7 sessions, this is number 1')).toBeInTheDocument();
    await fill();
    await send(1);
    expect(writes()[0]).toMatchObject({ path: PATH, body: { session_id: b.id, scheduled_date: '2099-01-05', scheduled_time: '10:00:00' } });
    for (const absent of ['package_id', 'client_id', 'package_group_id', 'separate_package']) expect(writes()[0].body).not.toHaveProperty(absent);
    await waitFor(() => expect(actions.bookedNext).toHaveBeenCalled());
  });

  test('a session that has a plan is sent as before', async () => {
    show(BookNextForm, inPackage());
    await fill();
    await send(1);
    expect(writes()[0].body).toMatchObject({ client_id: 'c-1', package_id: 'k-1', package_group_id: null });
    expect(writes()[0].body).not.toHaveProperty('session_id');
  });

  test('maybe one package in pieces: asked with the dates, and booked only once staff confirm it', async () => {
    refusal = { path: PATH, status: 409, code: 'PACKAGE_MAYBE_SPLIT', message: 'Please check what the client bought.', other_sessions: others };
    show(BookNextForm, alone());
    await fill();
    expect(box()).toBeNull();
    await send(1);
    expect(await screen.findByText('Please check what the client bought.')).toBeInTheDocument();
    expect(screen.getByText('12 Nov 2026, 4:00 PM · Completed')).toBeInTheDocument();
    expect(actions.bookedNext).not.toHaveBeenCalled();
    expect(box()).not.toBeChecked();
    fireEvent.click(box());
    await send(2);
    expect(writes()[1].body).toMatchObject({ separate_package: true, scheduled_time: '10:00:00' });
    await waitFor(() => expect(actions.bookedNext).toHaveBeenCalledTimes(1));
  });

  test('sent again without the tick, it is asked again; another refusal keeps the tick', async () => {
    const question = { path: PATH, status: 409, code: 'PACKAGE_MAYBE_SPLIT', message: 'Please check.', other_sessions: others };
    refusal = question;
    show(BookNextForm, alone());
    await fill();
    await send(1);
    await waitFor(() => expect(box()).not.toBeNull());
    refusal = question;
    await send(2);
    expect(writes()[1].body).not.toHaveProperty('separate_package');
    await waitFor(() => expect(box()).not.toBeNull());
    fireEvent.click(box());
    refusal = { path: PATH, status: 409, code: 'SLOT_TAKEN', message: 'This time is taken.' };
    await send(3);
    expect(await screen.findByText('This time is taken.')).toBeInTheDocument();
    expect(box()).toBeChecked();
  });

  test('the answer for one session is not carried to the next', async () => {
    refusal = { path: PATH, status: 409, code: 'PACKAGE_MAYBE_SPLIT', message: 'Please check.', other_sessions: others };
    const form = (b, isOpen) => <BookNextForm isOpen={isOpen} booking={b} onClose={jest.fn()} actions={actions} />;
    const { rerender } = render(form(alone(), true));
    await fill();
    await send(1);
    await waitFor(() => expect(box()).not.toBeNull());
    fireEvent.click(box());
    rerender(form(null, false));
    rerender(form(alone(), true));
    await waitFor(() => expect(screen.getByLabelText('Date')).toHaveValue(''));
    expect(box()).toBeNull();
    await fill();
    await send(2);
    expect(writes()[1].body).not.toHaveProperty('separate_package');
  });
});

describe('a date that has passed', () => {
  test('a start before now has passed, in India’s time; a day before today whatever its time', () => {
    const now = Date.parse('2026-12-23T20:00:00Z'); // 24 December, 1:30 am in India
    expect(isPastStart('2026-12-23', '', now)).toBe(true);
    expect(isPastStart('2026-12-24', '01:25', now)).toBe(true);
    expect(isPastStart('2026-12-24', '01:35', now)).toBe(false);
    expect(isPastStart('2026-12-24', '', now)).toBe(false);
    expect(isPastStart('', '', now)).toBe(false);
  });

  test.each([
    ['Reschedule', RescheduleForm, 'New date', 'Reschedule', 'PUT'],
    ['Book next', BookNextForm, 'Date', 'Book next session', 'POST'],
  ])('%s: a time is typed, the form says that nothing is sent, and it is saved', async (_n, Form, dateLabel, button, method) => {
    show(Form, inPackage());
    expect(screen.getByLabelText(dateLabel)).toHaveAttribute('data-min', '');
    expect(screen.queryByText(NOTHING_SENT)).toBeNull();
    type(dateLabel, '2026-01-05');
    expect(await screen.findByText(NOTHING_SENT)).toBeInTheDocument();
    expect(screen.getByText(/refused if it overlaps/)).toBeInTheDocument();
    expect(sent.filter((r) => r.path.endsWith('/availability'))).toHaveLength(0);
    await pickTime('03', '35', 'PM');
    press(button);
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toMatchObject({ method, body: { scheduled_date: '2026-01-05', scheduled_time: '15:35:00' } });
  });

  test('a day to come still offers the free times, and says nothing of the kind', async () => {
    show(RescheduleForm, inPackage());
    type('New date', '2099-01-05');
    expect(await screen.findByRole('button', { name: '10:00 AM' })).toBeInTheDocument();
    expect(screen.queryByText(NOTHING_SENT)).toBeNull();
  });
});

describe('Edit booking: a couple package', () => {
  const open = async (b) => {
    details = b;
    show(EditBookingForm, b);
    return screen.findByLabelText('Sessions in package');
  };
  const saveAndRead = async () => {
    press('Save changes');
    await waitFor(() => expect(writes()).toHaveLength(1));
    return writes()[0].body;
  };

  test('of 3: saved as a couple session with 3 sessions', async () => {
    const sessions = await open(booking());
    await choose(/Session type/, 'Couple package of 3');
    expect(sessions).toHaveValue(3);
    const body = await saveAndRead();
    expect(body).toMatchObject({ session_type: 'couple', session_count: 3 });
    expect(body).not.toHaveProperty('type_choice');
  });

  test('of another number: 2 or more, and one is refused', async () => {
    const sessions = await open(booking());
    await choose(/Session type/, 'Couple package of… (custom)');
    expect(sessions).toHaveValue(null);
    fireEvent.change(sessions, { target: { value: '1' } });
    press('Save changes');
    expect(await screen.findByText('Enter 2 or more sessions for a couple package.')).toBeInTheDocument();
    expect(writes()).toHaveLength(0);
    fireEvent.change(sessions, { target: { value: '5' } });
    expect(await saveAndRead()).toMatchObject({ session_type: 'couple', session_count: 5 });
  });

  test('an existing one is shown as what it is; saved unchanged, nothing is sent', async () => {
    const onClose = jest.fn();
    details = booking({ session_type: 'couple', session_count: 3 });
    show(EditBookingForm, details, { onClose });
    await screen.findByLabelText('Sessions in package');
    expect(screen.getByRole('button', { name: /Session type/ })).toHaveTextContent('Couple package of 3');
    press('Save changes');
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(writes()).toHaveLength(0);
  });

  test('one whose own count is empty shows its package’s, and saving something else does not touch it', async () => {
    const sessions = await open(booking({ session_type: 'couple', session_count: null, package_id: 'k-1', package: { package_type: 'couple_package_3', session_count: 3 } }));
    expect(sessions).toHaveValue(3);
    type('Price (₹)', '900');
    const body = await saveAndRead();
    expect(body).toMatchObject({ price: 900 });
    expect(body).not.toHaveProperty('session_count');
    expect(body).not.toHaveProperty('session_type');
  });

  test('"Couple" alone is one session', async () => {
    await open(booking({ session_type: 'couple', session_count: 3 }));
    await choose(/Session type/, 'Couple');
    const body = await saveAndRead();
    expect(body).toMatchObject({ session_count: 1 });
    expect(body).not.toHaveProperty('session_type');
  });

  test('finance’s edit window has the same choice', async () => {
    const onSave = jest.fn().mockResolvedValue({ success: true });
    render(<AdminEditSessionModal isOpen session={booking()} onClose={jest.fn()} onSave={onSave} onSuccess={jest.fn()} />);
    const select = await screen.findByLabelText('Session Type');
    fireEvent.change(select, { target: { value: 'couple_package_3' } });
    expect(screen.getByLabelText('Session Count')).toHaveValue(3);
    fireEvent.change(screen.getByLabelText('Session Count'), { target: { value: '4' } });
    expect(select).toHaveValue('couple_package_custom');
  });
});

describe('Add record for a new client', () => {
  const fillClient = () => {
    fireEvent.click(screen.getByRole('radio', { name: 'New client' }));
    type(/^First name/, 'Test');
    type(/^Last name/, 'Person');
    type(/^Email/, 'New.Person@Example.test');
    type(/^Phone/, '9000000001');
  };
  const fill = async ({ recordOnly = true } = {}) => {
    const view = show(ManualBookingForm, null, { recordOnly });
    fillClient();
    return view;
  };
  const users = () => writes().filter((r) => r.path === '/admin/users');

  test('without the client’s details nothing is sent', async () => {
    show(ManualBookingForm, null, { recordOnly: true });
    fireEvent.click(screen.getByRole('radio', { name: 'New client' }));
    press('Add record');
    await waitFor(() => expect(screen.getByLabelText(/^First name/)).toHaveAttribute('aria-invalid', 'true'));
    expect(writes()).toHaveLength(0);
  });

  test('an email or phone in use: the client who has it is offered, and taken instead of a second one', async () => {
    await fill();
    type('Therapist', 't-1');
    type(/^Amount/, '1500');
    refusal = {
      path: '/admin/users', status: 409, code: 'CLIENT_EXISTS', message: 'A client with this phone number already exists.',
      existing_clients: [{ id: 'c-7', first_name: 'Already', last_name: 'Here', email: 'already@example.test', phone_number: '+919000000001' }],
    };
    type('Session date', '2026-01-05');
    fireEvent.click(await screen.findByRole('button', { name: '10:00 AM' }));
    press('Add record');
    expect(await screen.findByText('A client with this phone number already exists.')).toBeInTheDocument();
    expect(users()[0].body).toMatchObject({ email: 'new.person@example.test', first_name: 'Test', refuse_known_phone: true });
    expect(screen.getByText('already@example.test · +919000000001')).toBeInTheDocument();
    press('Use Already Here');
    expect(screen.getByLabelText('Client id')).toHaveValue('c-7');
    expect(screen.getByLabelText('Client id')).toHaveAttribute('data-label', 'Already Here');
    press('Add record');
    await waitFor(() => expect(writes().some((r) => r.path === '/admin/bookings/record-only')).toBe(true));
    expect(users()).toHaveLength(1);
    expect(writes().at(-1).body).toMatchObject({ client_id: 'c-7', scheduled_date: '2026-01-05', scheduled_time: '10:00' });
  });

  test('the record refused after the client was made: tried again, the client is not made twice', async () => {
    await fill();
    type('Therapist', 't-1');
    type(/^Amount/, '1500');
    type('Session date', '2026-01-05');
    fireEvent.click(await screen.findByRole('button', { name: '10:00 AM' }));
    refusal = { path: '/admin/bookings/record-only', status: 409, message: 'This overlaps another booking.' };
    press('Add record');
    expect(await screen.findByText('This overlaps another booking.')).toBeInTheDocument();
    press('Add record');
    await waitFor(() => expect(writes()).toHaveLength(3));
    expect(writes().map((r) => r.path)).toEqual(['/admin/users', '/admin/bookings/record-only', '/admin/bookings/record-only']);
    expect(writes()[2].body.client_id).toBe('c-9');
    expect(writes()[2].body.request_key).toBe(writes()[1].body.request_key);
  });

  /** The form filled in, its record refused once the client was made. */
  const refusedAfterClient = async (more) => {
    const view = await fill(more);
    type('Therapist', 't-1');
    type(/^Amount/, '1500');
    type('Session date', '2026-01-05');
    fireEvent.click(await screen.findByRole('button', { name: '10:00 AM' }));
    refusal = { path: '/admin/bookings/record-only', status: 409, message: 'This overlaps another booking.' };
    press('Add record');
    await screen.findByText('This overlaps another booking.');
    expect(users()).toHaveLength(1);
    return view;
  };

  test('no password goes with the client, and the form says how they sign in', async () => {
    await refusedAfterClient();
    expect(users()[0].body).not.toHaveProperty('password');
    expect(screen.getByText('A client account is created. No message is sent to them. They use “Forgot password” to sign in.')).toBeInTheDocument();
  });

  test.each([
    ['first name', /^First name/, 'Other'],
    ['email', /^Email/, 'other@example.test'],
    ['phone', /^Phone/, '9000000002'],
  ])('another %s after the record was refused: another client is asked for', async (_what, field, value) => {
    await refusedAfterClient();
    type(field, value);
    press('Add record');
    await waitFor(() => expect(users()).toHaveLength(2));
  });

  test('"Existing client" chosen after the record was refused: the made client is forgotten', async () => {
    await refusedAfterClient();
    fireEvent.click(screen.getByRole('radio', { name: 'Existing client' }));
    fireEvent.click(screen.getByRole('radio', { name: 'New client' }));
    press('Add record');
    await waitFor(() => expect(users()).toHaveLength(2));
  });

  test('the form closed after the record was refused: the made client is forgotten', async () => {
    const view = await refusedAfterClient();
    const form = (isOpen) => <ManualBookingForm isOpen={isOpen} booking={null} onClose={jest.fn()} actions={actions} recordOnly />;
    view.rerender(form(false));
    view.rerender(form(true));
    fillClient();
    type('Therapist', 't-1');
    type(/^Amount/, '1500');
    type('Session date', '2026-01-05');
    fireEvent.click(await screen.findByRole('button', { name: '10:00 AM' }));
    press('Add record');
    await waitFor(() => expect(users()).toHaveLength(2));
  });

  test('New booking leaves the phone rule out: two people may share one', async () => {
    const { newClientBody } = jest.requireActual('../forms/manualBooking');
    const v = { ...manualInitialValues(), new_first_name: 'A', new_email: 'a@example.test', new_phone: '1' };
    expect(newClientBody(v, 'x')).not.toHaveProperty('refuse_known_phone');
    expect(newClientBody(v, 'x', { recordOnly: true })).toHaveProperty('refuse_known_phone', true);
  });
});

describe('the emergency contact', () => {
  const values = { ...manualInitialValues('2026-12-07'), session_type: 'package_3', schedules: [], date: '2099-01-01', time: '10:00', emergency_contact: ' +91 90000 00002 ' };

  test('goes, trimmed, with a booking and a whole package; not with a record, and not when empty', () => {
    expect(singleBookingBody(values, 'c', { recordOnly: false }).emergency_contact).toBe('+91 90000 00002');
    expect(packageUpfrontBody(values, 'c').emergency_contact).toBe('+91 90000 00002');
    expect(singleBookingBody(values, 'c', { recordOnly: true }).emergency_contact).toBeUndefined();
    expect(singleBookingBody({ ...values, emergency_contact: ' ' }, 'c', { recordOnly: false }).emergency_contact).toBeUndefined();
  });

  test('a field of New booking, at most 40 characters; Add record has none', () => {
    const view = show(ManualBookingForm, null);
    expect(screen.getByLabelText('Emergency contact number')).toHaveAttribute('maxlength', '40');
    view.unmount();
    show(ManualBookingForm, null, { recordOnly: true });
    expect(screen.queryByLabelText('Emergency contact number')).toBeNull();
  });
});
