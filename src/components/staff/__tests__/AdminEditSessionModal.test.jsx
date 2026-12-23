/** @jest-environment jsdom */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import AdminEditSessionModal from '../AdminEditSessionModal';

const mockShow = { showError: jest.fn(), showSuccess: jest.fn() };
jest.mock('../../../contexts/NotificationContext', () => ({ useNotification: () => mockShow }));
jest.mock('../../admin/AdminFreeTimes', () => ({ __esModule: true, default: () => null, kindForPackageType: () => 'individual' }));
jest.mock('../../../lib/api/staff', () => ({ adminApi: { getUsers: jest.fn(), getPsychologists: jest.fn() } }));

const client = (id, first, last) => ({ id, first_name: first, last_name: last, email: `${first}@example.test`.toLowerCase(), user: { email: `${first}@example.test`.toLowerCase() } });
const answer = (clients) => ({ success: true, data: { clients } });
const OWN = client('own', 'Mira', 'Own');
const SESSION = {
  id: 'session-1', client_id: 'own', client: { id: 'own', first_name: 'Mira', last_name: 'Own', user: { email: 'mira@example.test' } },
  psychologist_id: 'p1', scheduled_date: '2026-12-08', scheduled_time: '10:00:00', status: 'completed', session_type: 'individual', price: 1000,
};
const FIRST_FIFTY = [client('a', 'Aada', 'First'), client('b', 'Abel', 'Second')];

beforeEach(() => { jest.useFakeTimers(); jest.clearAllMocks(); });
afterEach(() => jest.useRealTimers());

const api = (getClients) => ({
  getClients: jest.fn(getClients),
  getPsychologists: jest.fn(async () => ({ success: true, data: { psychologists: [{ id: 'p1', first_name: 'Gauri', last_name: 'Rao' }] } })),
  updateSession: jest.fn(async () => ({ success: true, data: {} })),
});
const tick = (ms) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const open = async (apiClient) => {
  render(<AdminEditSessionModal isOpen onClose={jest.fn()} session={SESSION} onUpdateSuccess={jest.fn()} apiClient={apiClient} />);
  await tick(300);
  fireEvent.click(screen.getByRole('button', { name: 'Reassign Client' }));
};
const box = () => screen.getByPlaceholderText('Filter by name...');
const picker = () => screen.getAllByRole('combobox').find((s) => [...s.options].some((o) => o.text === 'Select Client'));
const offered = () => [...picker().options].map((o) => o.value).filter(Boolean);
const type = (value) => fireEvent.change(box(), { target: { value } });

test('nothing typed: the first 50 by name, and the session’s own client, selected', async () => {
  const a = api(async () => answer(FIRST_FIFTY));
  await open(a);
  expect(a.getClients).toHaveBeenCalledTimes(1);
  expect(a.getClients.mock.calls[0][0]).toMatchObject({ search: '' });
  expect(offered()).toEqual(['own', 'a', 'b']);
  expect(picker().value).toBe('own');
});

test('typing searches all clients after a short pause, and saving moves the session', async () => {
  const a = api(async ({ search }) => answer(search ? [client('z', 'Zoya', 'Thomas')] : FIRST_FIFTY));
  await open(a);
  type('zo');
  type('tho zo');
  await tick(100);
  expect(a.getClients).toHaveBeenCalledTimes(1);
  await tick(400);
  expect(a.getClients).toHaveBeenCalledTimes(2);
  expect(a.getClients.mock.calls[1][0]).toMatchObject({ search: 'tho zo' });
  expect(offered()).toEqual(['own', 'z']);
  expect(picker().value).toBe('own');
  fireEvent.change(picker(), { target: { value: 'z' } });
  await act(async () => { fireEvent.submit(document.querySelector('form')); });
  expect(a.updateSession.mock.calls[0][1].client_id).toBe('z');
});

test('a late answer to an earlier search never replaces a newer one', async () => {
  const waiting = {};
  const a = api(({ search }) => (search ? new Promise((done) => { waiting[search] = done; }) : Promise.resolve(answer(FIRST_FIFTY))));
  await open(a);
  type('a');
  await tick(400);
  type('ab');
  await tick(400);
  await act(async () => { waiting.ab(answer([client('new', 'Abab', 'New')])); });
  await act(async () => { waiting.a(answer([client('old', 'Abab', 'Old')])); });
  expect(offered()).toEqual(['own', 'new']);
});

test('a picked client stays picked through another search, even when the own client comes back in a list', async () => {
  const a = api(async ({ search }) => answer(search === 'mira' ? [OWN] : search ? [client('z', 'Zoya', 'Thomas')] : FIRST_FIFTY));
  await open(a);
  type('zoya');
  await tick(400);
  fireEvent.change(picker(), { target: { value: 'z' } });
  fireEvent.click(screen.getByRole('button', { name: 'Reassign Client' }));
  type('mira');
  await tick(400);
  expect(picker().value).toBe('z');
  expect(offered().sort()).toEqual(['own', 'z']);
});

test('a failed search says so and leaves the chosen client', async () => {
  let fail = true;
  const a = api(async ({ search }) => { if (search && fail) throw new Error('down'); return answer(search ? [client('z', 'Zoya', 'Thomas')] : FIRST_FIFTY); });
  await open(a);
  type('zoya');
  await tick(400);
  expect(screen.getByRole('alert').textContent).toMatch(/could not be searched/);
  expect(picker().value).toBe('own');
  fail = false;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await tick(0);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(offered()).toEqual(['own', 'z']);
});

test('the old API sends every client whatever is typed: the box still filters', async () => {
  const a = api(async () => answer([...FIRST_FIFTY, client('z', 'Zoya', 'Thomas')]));
  await open(a);
  type('zoya tho');
  await tick(400);
  await waitFor(() => expect(offered()).toEqual(['own', 'z']));
});

test('a client source without a search (the admin list) loads once and filters in the window', async () => {
  const { adminApi } = jest.requireMock('../../../lib/api/staff');
  adminApi.getUsers.mockResolvedValue({ success: true, data: { users: [{ id: 'u1', email: 'zoya@example.test', profile: { id: 'z', first_name: 'Zoya', last_name: 'Thomas' } }, { id: 'u2', email: 'aada@example.test', profile: { id: 'a', first_name: 'Aada', last_name: 'First' } }] } });
  const { getClients, ...a } = api();
  await open(a);
  type('zoya');
  await tick(400);
  expect(adminApi.getUsers).toHaveBeenCalledTimes(1);
  expect(offered()).toEqual(['own', 'z']);
});

test('moving a session already paid out is refused: koott-b’s message is brought into view, the form and its values stay', async () => {
  const scrolled = jest.fn();
  Element.prototype.scrollIntoView = scrolled;
  const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
  const words = 'Made-up refusal: this session was already paid out to its therapist.';
  const onClose = jest.fn();
  const a = {
    getClients: jest.fn(async () => answer(FIRST_FIFTY)),
    getPsychologists: jest.fn(async () => ({ success: true, data: { psychologists: [{ id: 'p1', first_name: 'Gauri', last_name: 'Rao' }, { id: 'p2', first_name: 'Hema', last_name: 'Das' }] } })),
    updateSession: jest.fn(async () => { throw Object.assign(new Error(words), { status: 409, code: 'MADE_UP' }); }),
  };
  render(<AdminEditSessionModal isOpen onClose={onClose} session={SESSION} onUpdateSuccess={jest.fn()} apiClient={a} />);
  await tick(300);
  fireEvent.click(screen.getByRole('button', { name: 'Reassign Specialist' }));
  const therapists = () => screen.getAllByRole('combobox').find((s) => [...s.options].some((o) => o.value === 'p2'));
  fireEvent.change(therapists(), { target: { value: 'p2' } });
  await act(async () => { fireEvent.submit(document.querySelector('form')); });
  expect(a.updateSession.mock.calls[0][1]).toMatchObject({ psychologist_id: 'p2' });
  expect(screen.getByRole('alert').textContent).toContain(words);
  expect(scrolled.mock.contexts).toContain(screen.getByRole('alert'));
  expect(screen.getByText('Hema Das')).toBeTruthy(); // still the one chosen
  expect(onClose).not.toHaveBeenCalled();
  expect(mockShow.showSuccess).not.toHaveBeenCalled();
  quiet.mockRestore();
  delete Element.prototype.scrollIntoView;
});

describe('only what was changed is sent', () => {
  const LOSS = { ...SESSION, session_type: 'package', price: 666.67, therapist_commission: 900, notes: 'Kept', payment: { payment_method: 'upi', transaction_id: 'T1' } };
  const open = async (session, over = {}) => {
    const a = { ...api(async () => answer(FIRST_FIFTY)), ...over };
    const onClose = jest.fn();
    render(<AdminEditSessionModal isOpen onClose={onClose} session={session} onUpdateSuccess={jest.fn()} apiClient={a} />);
    await tick(300);
    return { a, onClose };
  };
  const save = async () => {
    const form = document.querySelector('form');
    expect(form.checkValidity()).toBe(true); // the browser would not let an invalid one go
    await act(async () => { fireEvent.submit(form); });
  };
  const change = (from, to) => fireEvent.change(screen.getByDisplayValue(from), { target: { value: to } });

  test('another status on a package session sold at a loss: neither its price nor the therapist’s amount', async () => {
    const { a } = await open(LOSS);
    change('Completed', 'no_show');
    await save();
    expect(a.updateSession.mock.calls).toEqual([['session-1', { status: 'no_show' }]]);
  });

  test('the price alone, and a payment field with the ones it belongs to', async () => {
    const { a } = await open(LOSS);
    change('666.67', '700');
    change('T1', 'T2');
    await save();
    expect(a.updateSession.mock.calls[0][1]).toEqual({ price: 700, payment_method: 'upi', transaction_id: 'T2', razorpay_order_id: null, razorpay_payment_id: null });
  });

  test('a moved date goes with its time and, the first time, with the date it had', async () => {
    const { a } = await open(SESSION);
    fireEvent.change(screen.getAllByDisplayValue('2026-12-08')[0], { target: { value: '2026-12-09' } });
    await save();
    expect(a.updateSession.mock.calls[0][1]).toEqual({ scheduled_date: '2026-12-09', scheduled_time: '10:00', original_scheduled_date: '2026-12-08' });
  });

  test('a session loaded as cancelled keeps its price; picking a cancellation sets it to 0', async () => {
    const first = await open({ ...LOSS, status: 'cancelled' });
    change('Kept', 'Changed');
    await save();
    expect(first.a.updateSession.mock.calls[0][1]).toEqual({ notes: 'Changed' });
    cleanup();
    const second = await open(LOSS);
    change('Completed', 'cancelled');
    await save();
    expect(second.a.updateSession.mock.calls[0][1]).toEqual({ status: 'cancelled', price: 0 });
  });

  test('a cancellation undone before saving: the price is back and only the other change is sent', async () => {
    const { a, onClose } = await open(LOSS);
    change('Completed', 'cancelled');
    expect(screen.queryByDisplayValue('666.67')).toBeNull();
    change('Cancellation', 'refund_request');
    change('Refund Request', 'no_show');
    expect(screen.getByDisplayValue('666.67')).toBeTruthy();
    await save();
    expect(a.updateSession.mock.calls).toEqual([['session-1', { status: 'no_show' }]]);
    cleanup();
    const again = await open(LOSS);
    change('Completed', 'cancelled');
    change('Cancellation', 'completed');
    await save();
    expect(again.a.updateSession).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  test('a price typed after the cancellation stays', async () => {
    const { a } = await open(LOSS);
    const price = screen.getByDisplayValue('666.67');
    change('Completed', 'cancelled');
    fireEvent.change(price, { target: { value: '50' } });
    fireEvent.change(price, { target: { value: '0' } });
    change('Cancellation', 'no_show');
    await save();
    expect(a.updateSession.mock.calls[0][1]).toEqual({ status: 'no_show', price: 0 });
  });

  test('nothing changed: nothing sent, the window closes', async () => {
    const { a, onClose } = await open(LOSS);
    await save();
    expect(a.updateSession).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  test('a refusal is brought into view once, not on every key', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await open(LOSS, { updateSession: jest.fn(async () => { throw Object.assign(new Error('Made-up refusal'), { status: 400 }); }) });
    const scrolled = jest.fn();
    Element.prototype.scrollIntoView = scrolled;
    change('Completed', 'no_show');
    await save();
    expect(screen.getByRole('alert').textContent).toContain('Made-up refusal');
    change('Kept', 'Kep');
    change('Kep', 'Ke');
    expect(scrolled).toHaveBeenCalledTimes(1);
  });
});
