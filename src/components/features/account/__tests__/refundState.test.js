/** @jest-environment node */
// Story 3.9: how Refunds and Refund details read a refund. The estimate is 7 working
// days after the refund was raised, counted on India's calendar, so it is the same day
// under TZ=UTC, TZ=America/Los_Angeles and in India (near IST midnight too). The method
// and paid-at are 3.14's; without them the words fall back as before.

import { addWorkingDays, addWorkingDaysIST, dayOf } from '@/lib/format';
import {
  accountOf, expectedBy, footOf, methodOf, paidOnOf, stateOf, stepsOf, toAccountOf,
} from '../refundState';

const IST = 'Asia/Kolkata';
const refund = (over) => ({
  id: 'r1',
  status: 'approved',
  created_at: '2026-12-07T06:30:00.000Z', // Mon 7 Dec, 12:00 IST
  decided_at: '2026-12-07T09:10:00.000Z',
  updated_at: '2026-12-07T09:10:00.000Z',
  refunded_at: null,
  payment_method: 'upi',
  paid_at: '2026-12-02T07:00:00.000Z',
  ...over,
});

describe('the estimate (7 working days, India’s calendar)', () => {
  test('Mon 7 Dec → Wed 16 Dec (the weekend skipped)', () => {
    expect(dayOf(expectedBy(refund()).toISOString(), IST)).toBe('16 Dec 2026');
    expect(footOf(refund())).toBe('Expected by 16 Dec 2026');
  });

  test('just after IST midnight on a Saturday counts from Saturday, not the machine’s Friday', () => {
    const r = refund({ created_at: '2026-12-04T19:00:00.000Z' }); // Sat 5 Dec, 00:30 IST (Fri 19:00 UTC)
    expect(dayOf(expectedBy(r).toISOString(), IST)).toBe('15 Dec 2026');
  });

  test('just before IST midnight on a Friday', () => {
    const r = refund({ created_at: '2026-12-04T18:20:00.000Z' }); // Fri 4 Dec, 23:50 IST
    expect(dayOf(expectedBy(r).toISOString(), IST)).toBe('15 Dec 2026');
  });

  test('the same as addWorkingDays for a visitor in India, and the same time of day', () => {
    const at = '2026-11-13T04:30:00.000Z'; // Fri 13 Nov, 10:00 IST
    expect(addWorkingDaysIST(at, 1).toISOString()).toBe('2026-11-16T04:30:00.000Z'); // Mon
    if (process.env.TZ === 'Asia/Kolkata') expect(addWorkingDays(at, 7).toISOString()).toBe(addWorkingDaysIST(at, 7).toISOString());
    expect(addWorkingDaysIST(null, 7)).toBeNull();
    expect(addWorkingDaysIST('not a date', 7)).toBeNull();
  });

  test('only an open refund has an estimate; a done one says when it was credited', () => {
    expect(footOf(refund({ status: 'refunded', refunded_at: '2026-12-03T09:00:00.000Z' }))).toBe('Credited on 03 Dec 2026');
    expect(footOf(refund({ status: 'rejected' }))).toBe('We will write to you about this refund.');
  });

  test('a refund that failed is still open until staff settle it, and no day is promised', () => {
    const failed = refund({ status: 'failed' });
    expect(stateOf(failed)).toBe('open');
    expect(footOf(failed)).toBe('We will write to you about this refund.');
    expect(stepsOf(failed)[2]).toMatchObject({ done: false, note: null });
    expect(stepsOf(refund({ status: 'rejected' }))[2]).toMatchObject({ done: false, note: null });
    expect(stateOf(refund({ status: 'failed', refunded_at: '2026-12-03T09:00:00.000Z' }))).toBe('done'); // refunded by hand since
  });
});

describe('states', () => {
  test('done, open or closed, as before', () => {
    expect(stateOf(refund({ status: 'refunded' }))).toBe('done');
    expect(stateOf(refund({ status: 'approved', refunded_at: '2026-12-03T09:00:00.000Z' }))).toBe('done');
    for (const status of ['requested', 'pending', 'approved', 'processing', 'initiated', 'APPROVED']) {
      expect(stateOf(refund({ status }))).toBe('open');
    }
    expect(stateOf(refund({ status: 'rejected' }))).toBe('closed');
  });
});

describe('the payment method (Decision Q16) and paid-at', () => {
  test('UPI, card, net banking and wallet are named', () => {
    expect(accountOf(refund())).toBe('your UPI account');
    expect(toAccountOf(refund())).toBe('To your UPI account');
    expect(accountOf(refund({ payment_method: 'card' }))).toBe('your card account');
    expect(accountOf(refund({ payment_method: 'netbanking' }))).toBe('your net banking account');
    expect(accountOf(refund({ payment_method: ' Wallet ' }))).toBe('your wallet account');
  });

  test('missing or any other method: "the account you paid from", as before', () => {
    for (const payment_method of [null, undefined, '', 'emi', 'cash', 'bank_transfer']) {
      expect(methodOf(refund({ payment_method }))).toBeNull();
      expect(accountOf(refund({ payment_method }))).toBe('the account you paid from');
      expect(toAccountOf(refund({ payment_method }))).toBe('To the account you paid from');
    }
  });

  test('"Paid on": the IST day and time, then the method; the time alone with no method; nothing with no paid-at', () => {
    expect(paidOnOf(refund())).toBe('02 Dec 2026, 12:30 PM · UPI');
    expect(paidOnOf(refund({ payment_method: 'card' }))).toBe('02 Dec 2026, 12:30 PM · Card');
    expect(paidOnOf(refund({ payment_method: 'netbanking' }))).toBe('02 Dec 2026, 12:30 PM · Net banking');
    expect(paidOnOf(refund({ payment_method: null }))).toBe('02 Dec 2026, 12:30 PM');
    expect(paidOnOf(refund({ payment_method: 'emi' }))).toBe('02 Dec 2026, 12:30 PM');
    expect(paidOnOf(refund({ paid_at: '2026-12-01T18:45:00.000Z' }))).toBe('02 Dec 2026, 12:15 AM · UPI'); // after IST midnight
    expect(paidOnOf(refund({ paid_at: null }))).toBe('');
  });
});

describe('the timeline', () => {
  test('an open refund: two steps done, the money still to come', () => {
    const steps = stepsOf(refund());
    expect(steps.map((s) => s.title)).toEqual(['Session cancelled', 'Koott started your refund', 'Money back in your account']);
    expect(steps.map((s) => s.done)).toEqual([true, true, false]);
    expect(steps[2].note).toBe('Usually 5 to 7 working days');
  });

  test('not yet decided: only the cancel is done', () => {
    expect(stepsOf(refund({ decided_at: null, status: 'requested' })).map((s) => s.done)).toEqual([true, false, false]);
  });

  test('done: every step done, no note', () => {
    const steps = stepsOf(refund({ status: 'refunded', refunded_at: '2026-12-03T09:00:00.000Z' }));
    expect(steps.map((s) => s.done)).toEqual([true, true, true]);
    expect(steps[2].note).toBeNull();
  });
});

test('paid on: a payment staff entered with a day only has no time of day', () => {
  expect(paidOnOf({ paid_at: '2026-12-24T00:00:00+00:00' })).toBe('24 Dec 2026');
  expect(paidOnOf({ paid_at: '2026-12-24T00:00:01.000Z', payment_method: 'upi' })).toBe('24 Dec 2026, 5:30 AM · UPI');
});

test('the timeline says "Session cancelled" only when it was', () => {
  const titles = (status) => stepsOf({ status: 'failed', created_at: '2026-12-24T05:00:00Z', session: { status } }).map((s) => s.title);
  expect(titles('canceled')).toEqual(['Session cancelled', 'Koott started your refund', 'Money back in your account']);
  expect(titles('refunded')[0]).toBe('Session cancelled');
  expect(titles('booked')).toEqual(['Koott started your refund', 'Money back in your account']);
});
