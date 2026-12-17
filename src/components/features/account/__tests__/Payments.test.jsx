/** @jest-environment jsdom */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';

// Story 3.8: Payments on shared parts. The same one call, badges, lines and states as
// Payments2; times are India's, so it reads the same under TZ=UTC and TZ=America/Los_Angeles.

const mockPush = jest.fn();
// Story 3.12: Back with no in-app history (jsdom) replaces the page with its fallback.
const mockReplace = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush, replace: mockReplace }) }));
const api = { getPayments: jest.fn() };
jest.mock('../../../../lib/api/client', () => ({ clientApi: new Proxy({}, { get: (_, k) => (...a) => api[k](...a) }) }));

import Payments, { badgeOf } from '@/components/features/account/Payments';

const row = (over) => ({
  id: 'd4c3b2a1-6666-4f50-b006-000000000001',
  at: '2026-11-20T11:04:00.000Z',
  amount: 8100,
  currency: 'INR',
  order_id: 'order_Pk1HnJ5cX2eW8f',
  session_id: 'd93a4b17-3333-4c2d-9e03-000000000003',
  therapist_name: 'Meera Nair',
  plan_label: '6 session pack',
  state: 'paid',
  ...over,
});

async function open() {
  await act(async () => { render(<Payments />); });
}

beforeEach(() => { api.getPayments.mockReset(); mockPush.mockReset(); mockReplace.mockReset(); });

test('one card per payment, newest first as sent: amount, badge, order id, IST time, plan · therapist', async () => {
  api.getPayments.mockResolvedValue({ data: { payments: [
    row({ id: 'p3', amount: 1500, state: 'refund_pending', order_id: 'order_A', at: '2026-12-02T07:00:00.000Z', plan_label: '1 session' }),
    row({ id: 'p2', amount: 1200, state: 'refunded', order_id: 'order_B', therapist_name: 'Arjun Varma', plan_label: '1 session' }),
    row({ id: 'p1' }),
  ] } });
  await open();
  expect(api.getPayments).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('heading', { level: 1, name: 'Payments' })).toBeInTheDocument();
  const cards = screen.getAllByRole('article');
  expect(cards).toHaveLength(3);
  expect(within(cards[0]).getByText('₹1,500')).toBeInTheDocument();
  expect(within(cards[0]).getByText('Refund in progress')).toBeInTheDocument();
  expect(within(cards[0]).getByText('order_A')).toBeInTheDocument();
  expect(within(cards[0]).getByText('02 Dec 2026, 12:30 PM')).toBeInTheDocument(); // 07:00 UTC is 12:30 IST
  expect(within(cards[1]).getByText('Refunded')).toBeInTheDocument();
  expect(within(cards[1]).getByText('1 session · Arjun Varma')).toBeInTheDocument();
  expect(within(cards[2]).getByText('₹8,100')).toBeInTheDocument();
  expect(within(cards[2]).getByText('Paid')).toBeInTheDocument();
  expect(within(cards[2]).getByText('20 Nov 2026, 4:34 PM')).toBeInTheDocument();
});

test('the banner counts refunds on their way and opens Refunds', async () => {
  api.getPayments.mockResolvedValue({ data: { payments: [row({ id: 'a', state: 'refund_pending' }), row({ id: 'b', state: 'refund_pending' }), row({ id: 'c' })] } });
  await open();
  fireEvent.click(screen.getByRole('button', { name: /Active refunds: 2/ }));
  expect(mockPush).toHaveBeenCalledWith('/profile/refunds');
});

test('no banner without a refund on its way', async () => {
  api.getPayments.mockResolvedValue({ data: { payments: [row({ state: 'part_refunded' })] } });
  await open();
  expect(screen.queryByText(/Active refunds/)).not.toBeInTheDocument();
  expect(screen.getByText('Partly refunded')).toBeInTheDocument();
});

test('View Details opens the session; a payment with no session has none', async () => {
  api.getPayments.mockResolvedValue({ data: { payments: [row({ id: 'a' }), row({ id: 'b', session_id: null })] } });
  await open();
  const cards = screen.getAllByRole('article');
  fireEvent.click(within(cards[0]).getByRole('button', { name: 'View Details' }));
  expect(mockPush).toHaveBeenCalledWith('/profile/sessions/d93a4b17-3333-4c2d-9e03-000000000003');
  expect(within(cards[1]).queryByRole('button', { name: 'View Details' })).not.toBeInTheDocument();
});

test('a bare payment uuid shows shortened; copy takes the whole id', async () => {
  const writeText = jest.fn().mockResolvedValue();
  Object.assign(navigator, { clipboard: { writeText } });
  api.getPayments.mockResolvedValue({ data: { payments: [row({ order_id: null })] } });
  await open();
  expect(screen.getByText('D4C3B2A1')).toBeInTheDocument();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Copy the payment id' })); });
  expect(writeText).toHaveBeenCalledWith('d4c3b2a1-6666-4f50-b006-000000000001');
});

test('Back goes to /profile; Help opens WhatsApp with the payment question', async () => {
  api.getPayments.mockResolvedValue({ data: { payments: [] } });
  await open();
  fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
  expect(mockReplace).toHaveBeenCalledWith('/profile');
  const help = screen.getByRole('link', { name: /Help/ });
  expect(help.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/\d+\?text=Hi%20Koott%2C%20I%20have%20a%20question%20about%20a%20payment\.$/);
  expect(help).toHaveAttribute('target', '_blank');
});

test('empty: the words as before, no banner, no cards', async () => {
  api.getPayments.mockResolvedValue({ data: { payments: [] } });
  await open();
  expect(screen.getByText('No payments yet. Sessions you book and pay for will show here.')).toBeInTheDocument();
  expect(screen.queryByRole('article')).not.toBeInTheDocument();
});

test('loading, then an error with Try again, which runs the one read again', async () => {
  let fail;
  api.getPayments.mockReturnValueOnce(new Promise((_, reject) => { fail = reject; }));
  render(<Payments />);
  expect(screen.getByLabelText('Loading your payments')).toHaveAttribute('aria-busy', 'true');
  await act(async () => { fail(new Error('down')); });
  expect(screen.getByRole('alert')).toHaveTextContent("We couldn't load this. Try again, or chat with us."); // StateBlock's error (story 5.1)
  expect(screen.queryByText('No payments yet. Sessions you book and pay for will show here.')).not.toBeInTheDocument();
  api.getPayments.mockResolvedValueOnce({ data: { payments: [row()] } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
  expect(api.getPayments).toHaveBeenCalledTimes(2);
  expect(screen.getByText('₹8,100')).toBeInTheDocument();
});

test('badgeOf: koott-b\'s four states', () => {
  expect(badgeOf({ state: 'paid' }).label).toBe('Paid');
  expect(badgeOf({ state: 'refund_pending' }).label).toBe('Refund in progress');
  expect(badgeOf({ state: 'refunded' }).label).toBe('Refunded');
  expect(badgeOf({ state: 'part_refunded' }).label).toBe('Partly refunded');
  expect(badgeOf({}).label).toBe('Paid');
});
