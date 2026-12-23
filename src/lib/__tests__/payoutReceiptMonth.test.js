/** @jest-environment node */
// Story 5.5: the sessions a payout receipt is filled with are those of its month, the first and the last day included.
import { monthRangeFromDateRaw } from '@/lib/payoutReceipt';

test.each([
  ['2026-12-05', '2026-12-01', '2026-12-31'],
  ['2026-12-01', '2026-12-01', '2026-12-31'],
  ['2026-11-30', '2026-11-01', '2026-11-30'],
  ['2027-02-14', '2027-02-01', '2027-02-28'],
  ['2028-02-14', '2028-02-01', '2028-02-29'],
])('a receipt of %s: %s to %s', (date, dateFrom, dateTo) => {
  expect(monthRangeFromDateRaw(date)).toEqual({ dateFrom, dateTo });
});

test('no date, or one that can’t be read: this month', () => {
  jest.useFakeTimers({ now: new Date('2026-12-05T04:30:00.000Z') });
  for (const date of ['', undefined, 'x']) expect(monthRangeFromDateRaw(date)).toEqual({ dateFrom: '2026-12-01', dateTo: '2026-12-31' });
  jest.useRealTimers();
});
