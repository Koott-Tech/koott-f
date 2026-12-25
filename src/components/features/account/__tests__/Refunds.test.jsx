/** @jest-environment jsdom */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';

// Story 3.9: Refunds and Refund details on shared parts. The same one read
// (/clients/refunds), the same groups, amounts, order, estimate and states as
// Refunds2; the method and paid-at from 3.14 with today's words as the fallback.
// Times are India's, so this reads the same under TZ=UTC and TZ=America/Los_Angeles.

const mockPush = jest.fn();
// Story 3.12: Back with no in-app history (jsdom) replaces the page with its fallback.
const mockReplace = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush, replace: mockReplace }) }));
const api = { getRefunds: jest.fn() };
jest.mock('../../../../lib/api/client', () => ({ clientApi: new Proxy({}, { get: (_, k) => (...a) => api[k](...a) }) }));

import Refunds, { RefundDetails, refundMark } from '@/components/features/account/Refunds';

const DONE_ID = 'f2b8c1d3-5555-4e4f-a005-000000000001';
const OPEN_ID = '0c9e8d7b-5555-4e4f-a005-000000000002';

const session = (over) => ({
  id: 'e4b5c628-3333-4c2d-9e03-000000000004',
  status: 'cancelled',
  scheduled_date: '2026-12-01',
  scheduled_time: '11:00:00',
  price: 1200,
  amount: 1200,
  discount_amount: 0,
  coupon_code: null,
  psychologist: { first_name: 'Arjun', last_name: 'Varma' },
  ...over,
});

const DONE = {
  id: DONE_ID,
  session_id: 'e4b5c628-3333-4c2d-9e03-000000000004',
  status: 'refunded',
  currency: 'INR',
  amount_paid: 1200,
  amount_suggested: 1200,
  amount_refunded: 1200,
  created_at: '2026-11-28T10:15:00.000Z',
  decided_at: '2026-11-28T12:40:00.000Z',
  refunded_at: '2026-12-03T09:00:00.000Z',
  updated_at: '2026-12-03T09:00:00.000Z',
  session: session(),
  payment_method: 'card',
  paid_at: '2026-11-25T08:40:00.000Z',
};
const OPEN = {
  id: OPEN_ID,
  session_id: 'a6d7e84a-3333-4c2d-9e03-000000000006',
  status: 'approved',
  currency: 'INR',
  amount_paid: 1500,
  amount_suggested: 1500,
  amount_refunded: null,
  created_at: '2026-12-07T06:30:00.000Z',
  decided_at: '2026-12-07T09:10:00.000Z',
  refunded_at: null,
  updated_at: '2026-12-07T09:10:00.000Z',
  session: session({ id: 'a6d7e84a-3333-4c2d-9e03-000000000006', scheduled_date: '2026-12-09', scheduled_time: '10:30:00', price: 1500, amount: 1500, psychologist: { first_name: 'Meera', last_name: 'Nair' } }),
  payment_method: 'upi',
  paid_at: '2026-12-02T07:00:00.000Z',
};

beforeEach(() => { api.getRefunds.mockReset(); mockPush.mockReset(); mockReplace.mockReset(); });

describe('Refunds', () => {
  const open = async () => { await act(async () => { render(<Refunds />); }); };

  test('in progress first, then completed; each card: amount, mark, booking id, day raised, estimate or credited', async () => {
    api.getRefunds.mockResolvedValue({ data: { refunds: [DONE, OPEN] } });
    await open();
    expect(api.getRefunds).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { level: 1, name: 'Refunds' })).toBeInTheDocument();
    const groups = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(groups).toEqual(['In progress', 'Completed']);
    const cards = screen.getAllByRole('article');
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByText('₹1,500')).toBeInTheDocument();
    expect(within(cards[0]).getByText('In progress')).toBeInTheDocument();
    expect(within(cards[0]).getByText('A6D7E84A')).toBeInTheDocument();
    expect(within(cards[0]).getByText('07 Dec 2026')).toBeInTheDocument();
    expect(within(cards[0]).getByText('Expected by 16 Dec 2026')).toBeInTheDocument();
    expect(within(cards[1]).getByText('₹1,200')).toBeInTheDocument();
    expect(within(cards[1]).getByText('Completed')).toBeInTheDocument();
    expect(within(cards[1]).getByText('Credited on 03 Dec 2026')).toBeInTheDocument();
  });

  test('a refund that failed stands under In progress until staff settle it, without a day', async () => {
    api.getRefunds.mockResolvedValue({ data: { refunds: [{ ...OPEN, status: 'failed' }] } });
    await open();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['In progress']);
    expect(within(screen.getByRole('article')).getByText('We will write to you about this refund.')).toBeInTheDocument();
    expect(screen.queryByText(/Expected by|Closed|Completed/)).not.toBeInTheDocument();
  });

  // Story 5.8: staff check the refund of a cancelled pack session first; koott-b lists it apart.
  const VERIFYING = { id: 'v1', session_id: 'c81f2a90-3333-4c2d-9e03-000000000002', created_at: '2026-12-08T06:30:00.000Z', refund: 'after_check', session: { price: 0, amount: 4200 } };

  test.each([
    ['after_check', 'Once your cancellation is verified, your refund is made automatically.'],
    ['by_hand', "Once your cancellation is verified, we'll refund you."],
    ['a word the site does not know', ''],
  ])('being verified (%s): the day and the sentence, no amount, no details, and never "No refunds"', async (refund, words) => {
    api.getRefunds.mockResolvedValue({ data: { refunds: [], verifying: [{ ...VERIFYING, refund }] } });
    await open();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['In progress']);
    expect(screen.getByRole('article').textContent).toBe(`ID:C81F2A90Under verification08 Dec 2026${words}`);
    expect(screen.queryByRole('button', { name: 'View Details' })).not.toBeInTheDocument();
    expect(screen.queryByText('No refunds on your account.')).not.toBeInTheDocument();
  });

  test('being verified comes first under In progress, before those on their way', async () => {
    api.getRefunds.mockResolvedValue({ data: { refunds: [DONE, OPEN], verifying: [VERIFYING] } });
    await open();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['In progress', 'Completed']);
    expect(screen.getAllByRole('article').map((c) => within(c).getByText(/^[0-9A-F]{8}$/).textContent)).toEqual(['C81F2A90', 'A6D7E84A', 'E4B5C628']);
  });

  test('View Details opens the refund; copy takes the whole booking id', async () => {
    const writeText = jest.fn().mockResolvedValue();
    Object.assign(navigator, { clipboard: { writeText } });
    api.getRefunds.mockResolvedValue({ data: { refunds: [OPEN] } });
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'View Details' }));
    expect(mockPush).toHaveBeenCalledWith(`/profile/refunds/${OPEN_ID}`);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Copy the booking id' })); });
    expect(writeText).toHaveBeenCalledWith('a6d7e84a-3333-4c2d-9e03-000000000006');
  });

  test('Back goes to /profile/sessions; Help opens WhatsApp with the refund question', async () => {
    api.getRefunds.mockResolvedValue({ data: { refunds: [] } });
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
    expect(mockReplace).toHaveBeenCalledWith('/profile/sessions');
    const help = screen.getByRole('link', { name: /Help/ });
    expect(help.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/\d+\?text=Hi%20Koott%2C%20I%20have%20a%20question%20about%20a%20refund\.$/);
    expect(help).toHaveAttribute('target', '_blank');
  });

  test('empty, loading and error: the words as before', async () => {
    api.getRefunds.mockResolvedValue({ data: { refunds: [] } });
    await open();
    expect(screen.getByText('No refunds on your account.')).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });

  test('loading, then StateBlock\'s error (never "No refunds"), and Try again reads again (story 5.1)', async () => {
    let fail;
    api.getRefunds.mockReturnValueOnce(new Promise((_, reject) => { fail = reject; }));
    render(<Refunds />);
    expect(screen.getByLabelText('Loading your refunds')).toHaveAttribute('aria-busy', 'true');
    await act(async () => { fail(new Error('down')); });
    expect(screen.getByRole('alert')).toHaveTextContent("We couldn't load this. Try again, or chat with us.");
    expect(screen.queryByText('No refunds on your account.')).not.toBeInTheDocument();
    api.getRefunds.mockResolvedValueOnce({ data: { refunds: [] } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
    expect(api.getRefunds).toHaveBeenCalledTimes(2);
    expect(screen.getByText('No refunds on your account.')).toBeInTheDocument();
  });
});

describe('Refund details', () => {
  const open = async (id) => { await act(async () => { render(<RefundDetails refundId={id} />); }); };

  test('the session is still booked (an old request to cancel, story 5.8): nothing says that it was cancelled', async () => {
    api.getRefunds.mockResolvedValue({ data: { refunds: [{ ...OPEN, status: 'failed', session: { ...OPEN.session, status: 'booked' } }] } });
    await open(OPEN_ID);
    expect(screen.getByRole('heading', { level: 2, name: 'Session' })).toBeInTheDocument();
    expect(screen.queryByText(/cancelled/i)).not.toBeInTheDocument();
  });

  test('in progress: the method named in the hero and the amount block, the timeline, Paid on', async () => {
    api.getRefunds.mockResolvedValue({ data: { refunds: [DONE, OPEN] } });
    await open(OPEN_ID);
    expect(screen.getByRole('heading', { level: 1, name: 'Refund on its way' })).toBeInTheDocument();
    expect(screen.getByText('Refund', { exact: true })).toBeInTheDocument();
    expect(screen.getByText('₹1,500 will reach your UPI account in 5 to 7 working days.')).toBeInTheDocument();
    const status = screen.getByRole('region', { name: 'Refund status' });
    expect(within(status).getByText('In progress')).toBeInTheDocument();
    expect(within(status).getByText('Refund amount')).toBeInTheDocument();
    expect(within(status).getByText('To your UPI account')).toBeInTheDocument();
    const steps = within(status).getAllByRole('listitem');
    expect(steps.map((li) => li.textContent)).toEqual([
      'Session cancelled07 Dec 2026, 12:00 PM',
      'Koott started your refund07 Dec 2026, 2:40 PM',
      'Money back in your accountUsually 5 to 7 working days',
    ]);
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.getByText('Meera Nair')).toBeInTheDocument();
    expect(screen.getByText('Paid on')).toBeInTheDocument();
    expect(screen.getByText('02 Dec 2026, 12:30 PM · UPI')).toBeInTheDocument();
  });

  test('completed, paid by card: sent back to the card account, with its day', async () => {
    api.getRefunds.mockResolvedValue({ data: { refunds: [DONE, OPEN] } });
    await open(DONE_ID);
    expect(screen.getByRole('heading', { level: 1, name: 'Refund completed' })).toBeInTheDocument();
    expect(screen.getByText('₹1,200 was sent back to your card account on 03 Dec 2026.')).toBeInTheDocument();
    expect(screen.getByText('25 Nov 2026, 2:10 PM · Card')).toBeInTheDocument();
  });

  test.each([['failed', 'In progress'], ['rejected', 'Closed']])('%s: the page promises no money and no days', async (status, mark) => {
    api.getRefunds.mockResolvedValue({ data: { refunds: [{ ...OPEN, status }] } });
    await open(OPEN_ID);
    expect(screen.getByRole('heading', { level: 1, name: 'Refund' })).toBeInTheDocument();
    expect(screen.getByText('We will write to you about this refund.')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Refund status' })).getByText(mark)).toBeInTheDocument();
    expect(screen.queryByText(/working days|on its way/)).not.toBeInTheDocument();
  });

  test('no method or paid-at stored: "the account you paid from" as before, and no Paid on line', async () => {
    api.getRefunds.mockResolvedValue({ data: { refunds: [{ ...DONE, payment_method: null, paid_at: null }] } });
    await open(DONE_ID);
    expect(screen.getByText('₹1,200 was sent back to the account you paid from on 03 Dec 2026.')).toBeInTheDocument();
    expect(screen.getByText('To the account you paid from')).toBeInTheDocument();
    expect(screen.queryByText('Paid on')).not.toBeInTheDocument();
    expect(screen.getAllByText('E4B5C628').length).toBeGreaterThanOrEqual(2); // the card and the IDs block
  });

  test('an unknown method on an open refund: the fallback; Paid on ends at the time', async () => {
    api.getRefunds.mockResolvedValue({ data: { refunds: [{ ...OPEN, payment_method: 'emi' }] } });
    await open(OPEN_ID);
    expect(screen.getByText('₹1,500 will reach the account you paid from in 5 to 7 working days.')).toBeInTheDocument();
    expect(screen.getByText('02 Dec 2026, 12:30 PM')).toBeInTheDocument();
  });

  test('a coupon: its row and what it saved; View invoice opens the receipts', async () => {
    api.getRefunds.mockResolvedValue({ data: { refunds: [{ ...DONE, amount_refunded: 1000, session: session({ price: 1200, discount_amount: 200, amount: 1000, coupon_code: 'FIRSTSTEP' }) }] } });
    await open(DONE_ID);
    expect(screen.getByText('Coupon FIRSTSTEP')).toBeInTheDocument();
    expect(screen.getByText('− ₹200')).toBeInTheDocument();
    expect(screen.getByText('You saved ₹200 on this booking')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'View invoice' }));
    expect(mockPush).toHaveBeenCalledWith('/profile/receipts');
  });

  test('Back goes to /profile/refunds; Help asks about a refund', async () => {
    api.getRefunds.mockResolvedValue({ data: { refunds: [OPEN] } });
    await open(OPEN_ID);
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
    expect(mockReplace).toHaveBeenCalledWith('/profile/refunds');
    expect(screen.getByRole('link', { name: /Help/ }).getAttribute('href')).toContain('Hi%20Koott%2C%20I%20have%20a%20question%20about%20a%20refund.');
  });

  test('an unknown id, an error and loading: today’s words', async () => {
    api.getRefunds.mockResolvedValue({ data: { refunds: [OPEN] } });
    await open('nope');
    expect(screen.getByText('We couldn’t find that refund.')).toBeInTheDocument();
  });

  test('a failed read: StateBlock\'s error with Try again (story 5.1)', async () => {
    api.getRefunds.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce({ data: { refunds: [OPEN] } });
    await open(OPEN_ID);
    expect(screen.getByRole('alert')).toHaveTextContent("We couldn't load this. Try again, or chat with us.");
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
    expect(api.getRefunds).toHaveBeenCalledTimes(2);
    expect(document.querySelector('[data-state="error"]')).toBeNull();
    expect(screen.queryByText('We couldn’t find that refund.')).not.toBeInTheDocument();
    expect(screen.getByText('Refund on its way')).toBeInTheDocument();
  });
});

test('refundMark: Completed, In progress, Closed', () => {
  expect(refundMark({ status: 'refunded' }).label).toBe('Completed');
  expect(refundMark({ status: 'approved' }).label).toBe('In progress');
  expect(refundMark({ status: 'rejected' }).label).toBe('Closed');
});

// Story 5.8: a package session's refund comes once staff have started it. Its `reason` is
// null (it is a note for staff), and the session itself has no price of its own.
describe('a package session\'s refund', () => {
  const PACK = {
    ...OPEN, amount_paid: null, amount_suggested: 1300, reason: null, payment_method: null, paid_at: null,
    session: session({ id: OPEN.session_id, price: 0, amount: 0, package_id: 'k1', package: { package_type: 'package_3' }, coupon_code: null }),
  };
  const words = () => document.body.textContent;

  test.each([['with its session', PACK], ['its session gone', { ...PACK, session: null }]])('%s: the list and the details show no empty value', async (_l, refund) => {
    api.getRefunds.mockResolvedValue({ data: { refunds: [refund] } });
    const { unmount } = render(<Refunds />);
    expect(await screen.findByText('₹1,300')).toBeInTheDocument();
    expect(words()).not.toMatch(/null|undefined|NaN/i);
    unmount();
    await act(async () => { render(<RefundDetails refundId={OPEN_ID} />); });
    expect(screen.getAllByText(/₹1,300/).length).toBeGreaterThan(0);
    expect(words()).not.toMatch(/null|undefined|NaN/i);
  });

  // The pack was paid whole with its first session: "₹0" beside a real refund is not true.
  test.each([
    ['at ₹0, on its way', { ...PACK, session: { ...PACK.session, amount: null } }, []],
    ['at ₹0, paid back', { ...PACK, status: 'refunded', amount_refunded: 1300, refunded_at: '2026-12-08T09:00:00.000Z' }, []],
    ['with a price of its own', { ...PACK, session: { ...PACK.session, price: 1300, amount: 1300 } }, ['₹1,300', '₹1,300']],
    ['at ₹0 with something paid', { ...PACK, session: { ...PACK.session, amount: 1300 } }, ['₹0', '₹1,300']],
    ['at ₹0, nothing to pay back', { ...PACK, amount_suggested: 0 }, ['₹0', '₹0']],
    ['at ₹0, the refund refused', { ...PACK, status: 'rejected' }, ['₹0', '₹0']],
  ])('%s: the fee and the total', async (_l, refund, [fee, total]) => {
    api.getRefunds.mockResolvedValue({ data: { refunds: [refund] } });
    await act(async () => { render(<RefundDetails refundId={OPEN_ID} />); });
    const beside = (label) => screen.queryByText(label)?.closest('[data-bill] > * > *')?.textContent.replace(label, '');
    expect([beside('Session fee'), beside('Total paid')]).toEqual([fee, total]);
    // The rest of the screen stays.
    expect(screen.getByText('Refund amount')).toBeInTheDocument();
    expect(screen.getByText('Billing details')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View invoice' })).toBeInTheDocument();
  });
});
