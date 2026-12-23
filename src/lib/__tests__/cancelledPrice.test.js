import { pickStatus, typePrice } from '@/lib/cancelledPrice';

const start = (status, price) => ({ status, price, price_before: null });
/** 'x' picks a status, a number types a price. */
const play = (from, ...steps) => steps.reduce((v, s) => ({ ...v, ...(typeof s === 'number' ? typePrice(String(s)) : pickStatus(v, s)) }), from);

test.each([
  ['a cancellation is ₹0', ['cancelled'], '0'],
  ['another status after it: the price comes back', ['cancelled', 'completed'], '1500'],
  ['through a refund request and back: the price from before the first', ['cancelled', 'refund_request', 'cancelled', 'booked'], '1500'],
  ['a price typed before is what comes back', [1200, 'cancelled', 'booked'], '1200'],
  ['a price typed in between stays', ['cancelled', 700, 'booked'], '700'],
  ['so does a typed 0', ['cancelled', 0, 'booked'], '0'],
  ['twice', ['cancelled', 'booked', 'refund_request', 'booked'], '1500'],
])('%s', (_, steps, price) => expect(play(start('booked', '1500'), ...steps).price).toBe(price));

test('loaded as cancelled: its price stays, and nothing is put back that was never there', () => {
  expect(play(start('cancelled', '1500'), 'booked').price).toBe('1500');
  expect(play(start('cancelled', '0'), 'booked').price).toBe('0');
  expect(play(start('cancelled', '1500'), 'refund_request', 'booked').price).toBe('1500');
});
