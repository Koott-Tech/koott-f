/** @jest-environment jsdom */
// Story 7.3, "send the WhatsApp message again": koott-b's question first, nothing goes out
// before the yes, and the yes carries `seen` exactly as the question gave it. The real
// staff client runs here; only fetch is answered.
import '@testing-library/jest-dom';
import { useEffect } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

import BookingDialogs from '@/components/admin/bookings/BookingDialogs';
import { clearBookingCache } from '@/components/admin/bookings/BookingDrawer';
import useBookingActions from '@/components/admin/bookings/useBookingActions';
import { allowedActions } from '@/components/admin/bookings/bookingFormat';

const booking = {
  id: 's1', status: 'booked', scheduled_date: '2099-01-01', scheduled_time: '10:00:00', session_type: 'individual',
  client: { first_name: 'Asha', last_name: 'Menon' }, psychologist: { first_name: 'Ravi', last_name: 'Rao' },
};
const SEEN = '0b8f4c52-6a1e-4d7b-9f63-2f1f0f8f7a10.not_known';
const QUESTION = 'The last one may have arrived: nobody knows. If you send it again, the client may get it twice. Please ask them first if you can. Send it again?';
const ask = (seen = SEEN, message = QUESTION) => [409, { success: false, code: 'ASK_FIRST', message, seen }];

if (!window.CSS) window.CSS = { supports: () => false, escape: (s) => String(s) }; // jsdom has none

let answers;
let stored; // the session as koott-b has it now
let calls;
let actions;
function Host() {
  const mine = useBookingActions({ role: 'operations' });
  useEffect(() => { actions = mine; });
  return <BookingDialogs actions={mine} />;
}
const pick = async (id) => {
  const item = actions.menuFor(booking, { inDrawer: true }).find((a) => a.id === id);
  await act(async () => { await item.onAction(); });
};
const pressAgain = () => act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Send again' })); });

const realFetch = global.fetch;
beforeEach(() => {
  answers = [];
  stored = booking;
  clearBookingCache();
  calls = [];
  Object.values(mockToast).forEach((fn) => fn.mockReset?.());
  global.fetch = jest.fn(async (url, init) => {
    const json = (status, body) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => body, text: async () => JSON.stringify(body) });
    if (!/whatsapp-again$/.test(String(url))) {
      if (!stored) return json(404, { success: false, message: 'Session not found.' });
      return json(200, { success: true, data: { session: { ...stored, id: String(url).split('/').pop() } } });
    }
    calls.push({ url: String(url), method: init.method, body: JSON.parse(init.body) });
    const next = answers.shift();
    if (!next) throw new TypeError('Failed to fetch');
    const [status, body, wait] = next;
    if (wait) await wait;
    return json(status, body);
  });
  render(<Host />);
});
afterEach(() => { global.fetch = realFetch; });

test('the press only asks; Cancel sends nothing', async () => {
  answers = [ask()];
  await pick('whatsappClient');
  expect(calls).toHaveLength(1);
  expect(calls[0].url).toMatch(/\/admin\/sessions\/s1\/whatsapp-again$/);
  expect(calls[0]).toMatchObject({ method: 'POST', body: { to: 'client' } });
  expect(calls[0].body).toEqual({ to: 'client' });
  expect(screen.getByText(QUESTION)).toBeInTheDocument();
  expect(screen.getByText(/Asha Menon/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(calls).toHaveLength(1);
});

test('the yes gives back `seen`, says what koott-b says, and closes', async () => {
  answers = [ask(), [200, { success: true, message: 'WhatsApp took the message.', data: { to: 'therapist', result: 'sent', repeated: true } }]];
  await pick('whatsappTherapist');
  expect(screen.getByText(/Ravi Rao/)).toBeInTheDocument();
  await pressAgain();
  expect(calls[1].body).toEqual({ to: 'therapist', sure: true, seen: SEEN });
  expect(mockToast.success).toHaveBeenCalledWith('WhatsApp took the message.');
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(actions.version).toBe(1);
});

test('another message went since: the new question stays open, and the next yes carries the new `seen`', async () => {
  const other = 'WhatsApp took the last one, so it has probably arrived. Send it again?';
  answers = [ask(), ask('none', other), [200, { success: true, message: 'WhatsApp took the message.' }]];
  await pick('whatsappClient');
  await pressAgain();
  expect(screen.getByText(other)).toBeInTheDocument();
  expect(mockToast.success).not.toHaveBeenCalled();
  await pressAgain();
  expect(calls.map((c) => c.body.seen)).toEqual([undefined, SEEN, 'none']);
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
});

test('no answer after the yes: said as not known, and the same yes goes again', async () => {
  answers = [ask()];
  await pick('whatsappClient');
  await pressAgain();
  expect(mockToast.error.mock.calls[0][0]).toMatch(/not known whether the message went/);
  expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  answers = [[200, { success: true, message: 'WhatsApp took the message.' }]];
  await pressAgain();
  expect(calls[2].body).toEqual(calls[1].body);
});

test.each([
  [502, 'NOT_KNOWN', 'WhatsApp gave no clear answer. The message may have arrived, so please ask the client before you send it again.'],
  [502, 'NOT_SENT', 'WhatsApp did not take the message, so it was not sent. Please try again in a few minutes.'],
  [500, null, 'koott-b could not finish this. Please look at the session again before you repeat it.'],
])('%s %s after the yes: koott-b’s words until somebody closes them, and the next press asks anew', async (status, code, message) => {
  answers = [ask(), [status, { success: false, code, message }], ask('none')];
  await pick('whatsappClient');
  await pressAgain();
  expect(mockToast.error).toHaveBeenCalledWith(message, { duration: Infinity });
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  await pick('whatsappClient');
  expect(calls[2].body).toEqual({ to: 'client' });
});

test('refused at the first press: no question, and staff read why', async () => {
  const message = 'There is no phone number of the client.';
  answers = [[409, { success: false, code: 'NO_PHONE', message }]];
  await pick('whatsappClient');
  expect(mockToast.error).toHaveBeenCalledWith('Nothing was sent again.', { description: message });
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

const moved = { ...booking, psychologist: { first_name: 'Meera', last_name: 'Nair' }, scheduled_time: '15:00:00' };

test('a colleague moved the session meanwhile: the question names it as it is now', async () => {
  answers = [ask()];
  stored = moved;
  await pick('whatsappTherapist');
  expect(screen.getByText(/Meera Nair.*3:00/)).toBeInTheDocument();
  expect(screen.queryByText(/Ravi Rao/)).toBeNull();
});

test('moved between the question and the yes: the new question names the new person', async () => {
  answers = [ask(), ask('none')];
  await pick('whatsappTherapist');
  expect(screen.getByText(/Ravi Rao/)).toBeInTheDocument();
  stored = moved;
  await pressAgain();
  expect(screen.getByText(/Meera Nair.*3:00/)).toBeInTheDocument();
  expect(screen.queryByText(/Ravi Rao/)).toBeNull();
});

test('the session cannot be read: no question is shown, and an old one does not stay', async () => {
  answers = [ask(), ask(), ask('none')];
  stored = null;
  await pick('whatsappClient');
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(mockToast.error).toHaveBeenCalledWith('Nothing was sent again.', expect.anything());
  stored = booking;
  await pick('whatsappClient');
  stored = null;
  await pressAgain();
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(mockToast.success).not.toHaveBeenCalled();
});

test('a 200 that cannot be read is not "sent"', async () => {
  answers = [ask(), [200, null]];
  await pick('whatsappClient');
  await pressAgain();
  expect(mockToast.success).not.toHaveBeenCalled();
  expect(mockToast.error.mock.calls[0][0]).toMatch(/not known whether the message went/);
  expect(screen.getByRole('alertdialog')).toBeInTheDocument();
});

test.each([401, 403, 429])('%s after the yes: said that this press sent nothing', async (status) => {
  answers = [ask(), [status, { success: false, message: 'Refused.' }], [status, { success: false, message: 'Refused.' }]];
  await pick('whatsappClient');
  await pressAgain();
  expect(mockToast.error).toHaveBeenCalledWith('This press sent nothing.', { description: 'Refused.', duration: Infinity });
});

test('two clicks on the yes are one request', async () => {
  let go;
  answers = [ask(), [200, { success: true, message: 'WhatsApp took the message.' }, new Promise((r) => { go = r; })]];
  await pick('whatsappClient');
  await pressAgain();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Sending/ })); });
  expect(calls).toHaveLength(2);
  await act(async () => { go(); });
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
});

test('two questions asked at once: the later one is shown, whichever answer comes first', async () => {
  let go;
  answers = [ask(SEEN, 'Old question').concat(new Promise((r) => { go = r; })), ask('none', 'New question')];
  const item = (id) => actions.menuFor(booking, { inDrawer: true }).find((a) => a.id === id);
  let slow;
  act(() => { slow = item('whatsappClient').onAction(); });
  await pick('whatsappTherapist');
  await act(async () => { go(); await slow; });
  expect(screen.getByText('New question')).toBeInTheDocument();
  expect(screen.queryByText('Old question')).toBeNull();
});

test('offered in the drawer only, for a session still to come by India’s clock', () => {
  const ids = (b, o) => actions.menuFor(b, o).map((a) => a.id).filter((id) => id.startsWith('whatsapp'));
  expect(ids(booking, { inDrawer: true })).toEqual(['whatsappClient', 'whatsappTherapist']);
  expect(ids(booking)).toEqual([]);
  for (const b of [{ status: 'cancelled' }, { status: 'completed' }, { status: 'on_hold' }, { session_type: 'assessment' }, { scheduled_time: null }]) {
    expect(allowedActions({ ...booking, ...b }).whatsappAgain).toBe(false);
  }
  jest.useFakeTimers().setSystemTime(new Date('2099-01-01T04:29:00Z')); // 9:59 in India
  expect(allowedActions(booking).whatsappAgain).toBe(true);
  jest.setSystemTime(new Date('2099-01-01T04:31:00Z'));
  expect(allowedActions(booking).whatsappAgain).toBe(false);
  jest.useRealTimers();
});
