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

test('the admin list is read page by page, and two clients with one login are both there', async () => {
  const { adminApi } = jest.requireMock('../../../lib/api/staff');
  const row = (id, first) => ({ id: 'one-login', client_id: id, email: 'home@example.test', profile: { client_id: id, first_name: first, last_name: 'Shared' } });
  const pages = { 1: [row('a', 'Aada')], 2: [row('b', 'Bela')] };
  adminApi.getUsers.mockImplementation(async ({ page }) => ({ success: true, data: { users: pages[page], pagination: { page, limit: 1, total: 2, totalPages: 2 } } }));
  const { getClients, ...a } = api();
  await open(a);
  expect(adminApi.getUsers.mock.calls.map(([q]) => [q.role, q.page])).toEqual([['client', 1], ['client', 2]]);
  expect(offered()).toEqual(['own', 'a', 'b']);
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
    expect(a.updateSession.mock.calls).toEqual([['session-1', { status: 'no_show', status_was: 'completed' }]]);
  });

  test('the price alone, and a payment id alone', async () => {
    const { a } = await open(LOSS);
    change('666.67', '700');
    change('T1', 'T2');
    await save();
    expect(a.updateSession.mock.calls[0][1]).toEqual({ price: 700, transaction_id: 'T2' });
  });

  test.each(['no_show', 'completed', 'cancelled', 'booked'])('a corrected date or time on a %s session keeps its status', async (status) => {
    for (const [from, to, body] of [
      ['2026-12-08', '2026-12-09', { scheduled_date: '2026-12-09', scheduled_time: '10:00' }],
      ['10:00', '11:00', { scheduled_date: '2026-12-08', scheduled_time: '11:00' }],
    ]) {
      const { a } = await open({ ...SESSION, status });
      fireEvent.change(screen.getAllByDisplayValue(from)[0], { target: { value: to } });
      await save();
      expect(a.updateSession.mock.calls[0][1]).toEqual({ ...body, status, status_was: status });
      cleanup();
    }
  });

  test('finance’s payment method is a name, not a method: shown, sent only when another is picked', async () => {
    const named = { ...LOSS, payment: { payment_method: 'UPI Payment', transaction_id: 'T1' } };
    const first = await open(named);
    expect(screen.getByDisplayValue('UPI Payment')).toBeTruthy();
    change('T1', '');
    await save();
    expect(first.a.updateSession.mock.calls[0][1]).toEqual({ transaction_id: null });
    cleanup();
    const second = await open(named);
    change('UPI Payment', 'cash');
    await save();
    expect(second.a.updateSession.mock.calls[0][1]).toEqual({ payment_method: 'cash' });
  });

  test('changed by somebody else meanwhile: koott-b’s words, and a button that loads the session as it is now', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const words = 'Made-up: this session was changed meanwhile.';
    const { a, onClose } = await open(LOSS, {
      updateSession: jest.fn(async () => { throw Object.assign(new Error(words), { status: 409, code: 'SESSION_CHANGED' }); }),
      getSessionDetails: jest.fn(async () => ({ success: true, data: { session: { ...LOSS, status: 'cancelled', notes: 'Newer' } } })),
    });
    change('Completed', 'no_show');
    await save();
    expect(screen.getByRole('alert').textContent).toContain(words);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Reload the session' }));
    await tick(300);
    await tick(300);
    expect(a.getSessionDetails).toHaveBeenCalledWith('session-1');
    expect(screen.getByDisplayValue('Cancellation')).toBeTruthy();
    expect(screen.getByDisplayValue('Newer')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    change('Cancellation', 'booked');
    a.updateSession.mockImplementation(async () => ({ success: true, data: {} }));
    await save();
    expect(a.updateSession.mock.calls[1][1]).toEqual({ status: 'booked', status_was: 'cancelled' });
  });

  test.each(['SESSION_COMPLETED', 'SESSION_PAID_OUT'])('%s: koott-b’s words, the form stays open and offers no reload', async (code) => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const { onClose } = await open(LOSS, { getSessionDetails: jest.fn(), updateSession: jest.fn(async () => { throw Object.assign(new Error('Made-up words.'), { status: 409, code }); }) });
    change('Completed', 'no_show');
    await save();
    expect(screen.getByRole('alert').textContent).toContain('Made-up words.');
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Reload the session' })).toBeNull();
  });

  test('finance changes the price of a completed session: no text goes along (story 5.2)', async () => {
    const { a, onClose } = await open(LOSS);
    change('666.67', '700');
    await save();
    expect(a.updateSession.mock.calls).toEqual([['session-1', { price: 700 }]]);
    expect(onClose).toHaveBeenCalled();
  });

  test('a text koott-b has and finance did not see: its words, and what was typed stays', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const words = 'This session already has this text, so nothing was saved. Operations or an admin can change it.';
    const { onClose } = await open(LOSS, { updateSession: jest.fn(async () => { throw Object.assign(new Error(words), { status: 409, code: 'TEXT_ALREADY_STORED' }); }) });
    change('666.67', '700');
    await save();
    expect(screen.getByRole('alert').textContent).toContain(words);
    expect(screen.getByDisplayValue('700')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  test('another therapist, and koott-b cleared the amount in the box: said after saving', async () => {
    const { a } = await open(LOSS, {
      getPsychologists: jest.fn(async () => ({ success: true, data: { psychologists: [{ id: 'p1', first_name: 'Gauri', last_name: 'Rao' }, { id: 'p2', first_name: 'Hema', last_name: 'Das' }] } })),
      updateSession: jest.fn(async () => ({ success: true, data: { therapist_commission: null } })),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Reassign Specialist' }));
    fireEvent.change(screen.getAllByRole('combobox').find((s) => [...s.options].some((o) => o.value === 'p2')), { target: { value: 'p2' } });
    await save();
    expect(a.updateSession.mock.calls[0][1]).toEqual({ psychologist_id: 'p2', notify_doctor: true });
    expect(mockShow.showSuccess).toHaveBeenCalledWith(expect.stringMatching(/was ₹900 in the form\. It is now worked out/), 'Update Success');
  });

  test('loaded as cancelled, another status and back: the stored price stays, nothing is sent', async () => {
    const { a, onClose } = await open({ ...LOSS, status: 'cancelled' });
    change('Cancellation', 'booked');
    change('Booked', 'cancelled');
    expect(screen.getByDisplayValue('666.67')).toBeTruthy();
    await save();
    expect(a.updateSession).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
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
    expect(second.a.updateSession.mock.calls[0][1]).toEqual({ status: 'cancelled', status_was: 'completed', price: 0 });
  });

  test('a cancellation undone before saving: the price is back and only the other change is sent', async () => {
    const { a, onClose } = await open(LOSS);
    change('Completed', 'cancelled');
    expect(screen.queryByDisplayValue('666.67')).toBeNull();
    change('Cancellation', 'refund_request');
    change('Refund Request', 'no_show');
    expect(screen.getByDisplayValue('666.67')).toBeTruthy();
    await save();
    expect(a.updateSession.mock.calls).toEqual([['session-1', { status: 'no_show', status_was: 'completed' }]]);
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
    expect(a.updateSession.mock.calls[0][1]).toEqual({ status: 'no_show', status_was: 'completed', price: 0 });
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

test('another session opened while the lists still load: its own values, and nothing of the last one is sent', async () => {
  const a = api(async () => answer(FIRST_FIFTY));
  const view = (session) => <AdminEditSessionModal isOpen={Boolean(session)} onClose={jest.fn()} session={session} onUpdateSuccess={jest.fn()} apiClient={a} />;
  const { rerender } = render(view({ ...SESSION, price: 4500, notes: 'Of the first', therapist_commission: 900 }));
  await tick(300);
  rerender(view(null));
  a.getClients.mockReturnValue(new Promise(() => {})); // never answers
  rerender(view({ ...SESSION, id: 'session-2', price: 700, notes: 'Of the second', therapist_commission: 500 }));
  await tick(0);
  const price = [...document.querySelectorAll('input')].find((i) => i.value === '700');
  expect(price).toBeTruthy();
  fireEvent.change(price, { target: { value: '800' } });
  await tick(1000);
  expect(price.value).toBe('800');
  await act(async () => { fireEvent.submit(document.querySelector('form')); });
  expect(a.updateSession.mock.calls).toEqual([['session-2', { price: 800 }]]);
});

test('a therapist picked while the list had failed stays picked when the list is loaded again', async () => {
  const doctors = (...ids) => ({ success: true, data: { psychologists: ids.map((id) => ({ id, first_name: 'Made', last_name: id })) } });
  const a = api(async () => answer(FIRST_FIFTY));
  a.getPsychologists.mockResolvedValueOnce(doctors('p2', 'p3')).mockRejectedValueOnce(new Error('Made-up failure')).mockResolvedValueOnce(doctors('p1', 'p2', 'p3'));
  const view = (session) => <AdminEditSessionModal isOpen={Boolean(session)} onClose={jest.fn()} session={session} onUpdateSuccess={jest.fn()} apiClient={a} />;
  const { rerender } = render(view(SESSION));
  await tick(300);
  rerender(view(null));
  rerender(view({ ...SESSION })); // opened again: the list fails, the last one is still there
  await tick(300);
  fireEvent.click(screen.getByRole('button', { name: 'Reassign Specialist' }));
  const therapists = () => screen.getAllByRole('combobox').find((s) => [...s.options].some((o) => o.value === 'p3'));
  fireEvent.change(therapists(), { target: { value: 'p2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Reassign Specialist' })); // picking closed the list
  await act(async () => { fireEvent.click(screen.getByText('Try again')); });
  await tick(300);
  await act(async () => { fireEvent.submit(document.querySelector('form')); });
  expect(a.updateSession.mock.calls[0]?.[1]).toMatchObject({ psychologist_id: 'p2' });
});
