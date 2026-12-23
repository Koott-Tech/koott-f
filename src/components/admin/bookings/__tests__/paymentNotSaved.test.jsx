/** @jest-environment jsdom */
// Story 5.8: payment details sent with an edit of a session that has no payment are not
// saved. koott-b says so (`paymentSaved: false`), and both edit forms pass it on.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
globalThis.CSS ??= { escape: (s) => String(s) };
const mockSaid = jest.fn();
jest.mock('../../../board/base/toast/toast.tsx', () => ({ toast: { success: (t) => mockSaid(t), info: (t) => mockSaid(t), error: (t) => mockSaid(t) }, Toaster: () => null }));
jest.mock('../../../../contexts/NotificationContext', () => ({ useNotification: () => ({ showSuccess: (t) => mockSaid(t), showError: jest.fn() }) }));

import AdminEditSessionModal from '../../../staff/AdminEditSessionModal';
import EditBookingForm from '../forms/EditBookingForm';

const NOTE = 'This session has no payment, so the payment details were not saved.';
let count = 0;
let session;
let saved;
beforeEach(() => {
  mockSaid.mockClear();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  count += 1;
  session = {
    id: `pay-${count}`, client_id: 'c-1', psychologist_id: 't-1', status: 'booked', price: 1000, session_type: 'individual', notes: '',
    client: { first_name: 'Test', last_name: 'Client' }, psychologist: { first_name: 'Test', last_name: 'Therapist' }, scheduled_date: '2099-01-01', scheduled_time: '10:00:00',
  };
  global.fetch = jest.fn(async (input, init = {}) => {
    const path = new URL(String(input), 'http://localhost').pathname;
    const body = init.method === 'PUT' ? { success: true, data: { ...session }, ...saved }
      : { success: true, data: path.endsWith(session.id) ? { session } : [] };
    return { ok: true, status: 200, headers: new Headers({ 'content-type': 'application/json' }), json: async () => body, text: async () => JSON.stringify(body), clone() { return this; } };
  });
});
afterEach(() => jest.restoreAllMocks());

const FORMS = [
  ['Edit booking', async () => {
    render(<EditBookingForm isOpen booking={session} onClose={jest.fn()} actions={{ editSaved: () => false }} />);
    const button = await screen.findByRole('button', { name: 'Save changes' });
    await waitFor(() => expect(button).toBeEnabled());
    return () => fireEvent.click(button);
  }],
  ['the finance window', async () => {
    render(<AdminEditSessionModal isOpen session={session} onClose={jest.fn()} onSuccess={jest.fn()} />);
    await act(async () => {});
    return () => fireEvent.submit(document.querySelector('form'));
  }],
];

describe.each(FORMS)('%s', (_form, open) => {
  test.each([
    ['false', { paymentSaved: false }, true],
    ['true', { paymentSaved: true }, false],
    ['not sent (koott-b of today)', {}, false],
  ])('paymentSaved %s', async (_label, more, told) => {
    saved = more;
    const save = await open();
    const price = () => [...document.querySelectorAll('input')].find((i) => i.value === '1000');
    await waitFor(() => expect(price()).toBeTruthy()); // the finance window fills in a moment later
    fireEvent.change(price(), { target: { value: '1200' } }); // something to save
    await act(async () => { save(); });
    await waitFor(() => expect(mockSaid).toHaveBeenCalled());
    expect(mockSaid.mock.calls.flat().join(' ').includes(NOTE)).toBe(told);
  });
});
