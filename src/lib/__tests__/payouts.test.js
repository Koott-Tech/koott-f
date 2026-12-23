/** @jest-environment node */
import { canMarkPaid, markPaidBody, markPaidRefusal, payoutPeriod, payoutQuery, payoutTotals, sessionsToPay, receiptFigures, receiptMatches, amountsProblem, paise, commissionEdit, noClearAnswer, savedDiffers } from '@/lib/payouts';
import { payoutReceiptTotals } from '@/lib/payoutReceipt';

const range = (from, to) => ({ from: new Date(`${from}T00:00:00+05:30`), to: new Date(`${to}T23:59:59+05:30`) });
const NOW = new Date('2026-12-20T06:00:00Z');

test('a range goes whole to both tabs, with the month and year for the old API', () => {
  const p = payoutPeriod(range('2026-09-01', '2026-11-30'), NOW);
  expect(payoutQuery('pending', p)).toEqual({ month: 9, year: 2026, dateFrom: '2026-09-01', dateTo: '2026-11-30', listOnly: 'true' });
  expect(payoutQuery('completed', p)).toEqual({ status: 'completed', dateFrom: '2026-09-01', dateTo: '2026-11-30', listOnly: 'true' });
});

test('one therapist is asked for alone and with sessions', () => {
  const p = payoutPeriod(range('2026-12-01', '2026-12-31'), NOW);
  expect(payoutQuery('pending', p, 'p1')).toEqual({ month: 12, year: 2026, dateFrom: '2026-12-01', dateTo: '2026-12-31', psychologistId: 'p1' });
  expect(payoutQuery('completed', p, 'p1')).toEqual({ status: 'completed', dateFrom: '2026-12-01', dateTo: '2026-12-31', psychologistId: 'p1' });
});

test('"All" asks Pending for a wide range, and never sends that range to Mark as paid', () => {
  const p = payoutPeriod({ all: true }, NOW);
  expect(payoutQuery('pending', p)).toMatchObject({ dateFrom: '2020-01-01', dateTo: '2028-12-31', month: 12, year: 2026 });
  expect(payoutQuery('completed', p)).toEqual({ status: 'completed', listOnly: 'true' });
  const body = markPaidBody({ psychologistId: 'p1', toPay: { sessionIds: ['a'] }, period: p });
  expect(body).toEqual({ psychologist_id: 'p1', sessionIds: ['a'], dateFrom: null, dateTo: null, month: 12, year: 2026 });
});

test('the sessions to pay are the due ones only: completed and no-show, each once', () => {
  const s = (id, status, payout_status, doctor_wallet = 600) => ({ session_id: id, status, payout_status, doctor_wallet });
  const pay = sessionsToPay({
    total_sessions: 4, pending_payout_amount: 99999,
    session_details: [s('a', 'completed', 'pending'), s('b', 'completed', 'pending'), s('c', 'no_show', 'pending'), s('c', 'no_show', 'pending'), s('d', 'booked', 'not_due'), { status: 'completed', payout_status: 'pending', doctor_wallet: 5 }],
  });
  expect(pay).toMatchObject({ sessionIds: ['a', 'b', 'c'], count: 3, amount: 1800 });
});

test('totals are unknown, not zero, when a list is missing or has no amounts', () => {
  expect(payoutTotals(null, 'pending')).toEqual({ count: null, amount: null, sessions: null });
  expect(payoutTotals([{ pending_payout_amount: null, total_doctor_wallet: null, total_sessions: null }], 'pending')).toEqual({ count: 1, amount: null, sessions: null });
  expect(payoutTotals([{ pending_payout_amount: 1800, total_sessions: 4, completed_sessions: 3 }, { pending_payout_amount: 0, completed_sessions: 0, total_sessions: 1 }], 'pending')).toEqual({ count: 2, amount: 1800, sessions: 3 });
  expect(payoutTotals([], 'completed')).toEqual({ count: 0, amount: 0, sessions: 0 });
});

test('a therapist with nothing due cannot be marked', () => {
  expect(canMarkPaid({ can_mark_paid: false, pending_payout_amount: 0 })).toBe(false);
  expect(canMarkPaid({ can_mark_paid: true, pending_payout_amount: null })).toBe(true);
});

test.each([
  [409, 'ALREADY_PAID', 'close', true], [409, 'PAYOUT_CHANGED', 'reread', true], [409, 'PAYOUT_BUSY', 'keep', false],
  [404, 'NOTHING_TO_PAY', 'close', true], [400, 'BAD_REQUEST', 'keep', false], [503, 'DATABASE_UPDATE_NEEDED', 'keep', false],
  [500, 'INTERNAL_ERROR', 'close', true],
])('refusal %s %s: dialog %s, reload %s, the API’s words shown', (status, code, dialog, reload) => {
  expect(markPaidRefusal({ status, code, message: 'words', body: { success: false } })).toEqual({ message: 'words', dialog, reload });
});

test('no answer: both lists are read again and it says the payout may have been saved', () => {
  for (const error of [{ status: 0, code: 'network' }, { status: 0, code: 'timeout' }, { status: 200, code: 'invalid_json' }]) {
    expect(markPaidRefusal(error)).toMatchObject({ dialog: 'close', reload: true, message: expect.stringContaining('may or may not') });
  }
});

test('a receipt matches what was saved in whole paise, never as floating-point numbers', () => {
  const stated = receiptFigures({ count: 3, amount: 0.1 + 0.2 });
  expect(stated).toEqual({ session_count: 3, total_doctor_wallet: 0.3, tds_amount: 0.03, net_payout: 0.27 });
  expect(receiptMatches(stated, { session_count: 3, total_doctor_wallet: '0.30', tds_amount: 0.030000000000000002, net_payout: '0.27' })).toBe(true);
  expect(receiptMatches(stated, { ...stated, net_payout: 0.26 })).toBe(false);
  expect(receiptMatches(stated, { ...stated, session_count: 2 })).toBe(false);
  ['tds_amount', 'net_payout'].forEach((key) => {
    expect(receiptMatches(stated, { ...stated, [key]: null })).toBe(false);
  });
  expect(receiptMatches(stated, undefined)).toBe(false);
});

test('the API before 5.5 sends no count and no amount before TDS: the other two decide; when they are there they must match', () => {
  const stated = receiptFigures({ count: 3, amount: 1800 });
  expect(receiptMatches(stated, { tds_amount: 180, net_payout: 1620 })).toBe(true);
  expect(receiptMatches(stated, { tds_amount: 120, net_payout: 1080 })).toBe(false);
  expect(receiptMatches(stated, { session_count: 2, tds_amount: 180, net_payout: 1620 })).toBe(false);
  expect(receiptMatches(stated, { total_doctor_wallet: 1799.99, tds_amount: 180, net_payout: 1620 })).toBe(false);
});

test('Koott’s share: a loss may be saved, one paisa above the session’s amount may not, nor may an empty or worded amount', () => {
  const row = (company_amount, doctor_amount = '900', session_amount = '666.67') => ({ session_amount, doctor_amount, company_amount });
  expect(amountsProblem(row('-233.33'))).toBe('');
  expect(amountsProblem(row('666.67', '0'))).toBe('');
  expect(amountsProblem(row('666.68', '-0.01'))).toBe('Commission cannot exceed session amount (₹666.67)');
  ['', 'abc', '-', null].forEach((v) => {
    expect(amountsProblem(row(v))).toMatch(/valid amount/);
    expect(amountsProblem(row('-233.33', v))).toMatch(/valid amount/);
    expect(amountsProblem(row('-233.33', '900', v))).toMatch(/valid amount/);
  });
  expect(amountsProblem(row('-1100', '900', '-200'))).toMatch(/valid amount/);
});

test('a sum to the paisa, and never −0', () => {
  expect([-233.33, -233.33, -233.34].reduce((t, v) => paise(t + v), 0)).toBe(-700);
  expect(Object.is(paise(-1e-12), 0)).toBe(true);
});

test('what is paid is the total less the rounded TDS, the same for the check and the preview', () => {
  const stated = receiptFigures({ count: 1, amount: 1234.55 });
  expect(stated).toEqual({ session_count: 1, total_doctor_wallet: 1234.55, tds_amount: 123.46, net_payout: 1111.09 });
  expect(receiptMatches(stated, { ...stated })).toBe(true);
  expect(payoutReceiptTotals({ rows: [{ type: 'x', amount: '1234.55' }], tdsPercent: '10' })).toMatchObject({ subtotal: 1234.55, tds: 123.46, total: 1111.09 });
  for (let p = 5; p < 200000; p += 10) {
    const { tds_amount, net_payout } = receiptFigures({ count: 1, amount: p / 100 });
    if (Math.round(tds_amount * 100) + Math.round(net_payout * 100) !== p) throw new Error(`does not add up at ${p}`);
  }
});

test('Mark as paid says so when what was saved is not what the dialog showed, or is not all there', () => {
  const toPay = { count: 3, amount: 1800 };
  const saved = { session_count: 3, total_doctor_wallet: 1800, tds_amount: 180, net_payout: 1620 };
  expect(savedDiffers(toPay, saved)).toBe('');
  expect(savedDiffers(toPay, { ...saved, session_count: 2, total_doctor_wallet: 1200, tds_amount: 120, net_payout: 1080 })).toMatch(/In the dialog: 3 sessions, ₹1,800.00.*Saved: 2 sessions, ₹1,200.00 before TDS, TDS ₹120.00, paid ₹1,080.00\./);
  expect(savedDiffers(toPay, { tds_amount: 180, net_payout: 1620 })).toBe('');
  expect(savedDiffers(toPay, {})).toMatch(/Saved: TDS not given, paid not given/);
});

describe('a row of the finance tables', () => {
  const row = (session_amount, doctor_amount, company_amount) => ({ session_amount: String(session_amount), doctor_amount: String(doctor_amount), company_amount: String(company_amount) });
  const CLOSED = (word) => ({ problem: `This session is ${word}, so nothing is paid for it. Change its status first.` });

  test('nothing for this address when no amount, payout status or First / Follow-up changed', () => {
    expect(commissionEdit({ ...row(1500, 900, 600), session_amount: '1500.00' }, row(1500, 900, 600), { status: 'completed' })).toEqual({});
    expect(commissionEdit(row(1000, 0, 0), row(1000, 0, 0), { status: 'cancelled' })).toEqual({});
  });

  test('the session amount goes with every amount and payout status; the therapist’s as typed', () => {
    expect(commissionEdit(row(900, 1000, -100), row(900, 900, 0))).toEqual({ body: { commission_amount: -100, session_amount: 900, doctor_wallet: 1000 } });
    expect(commissionEdit(row(1600, 1000, 600), row(1500, 900, 600))).toEqual({ body: { commission_amount: 600, session_amount: 1600, doctor_wallet: 1000 } });
    expect(commissionEdit(row(900, 900, 0), row(900, 900, 0), { payoutStatus: 'paid' })).toEqual({ body: { commission_amount: 0, session_amount: 900, payout_status: 'paid' } });
    expect(commissionEdit(row(900, 900, 0), row(900, 900, 0), { sequence: 'first' })).toEqual({ body: { commission_amount: 0, session_amount: 900, session_sequence: 'first' } });
  });

  test('a cancelled or refunded one: no amount, no First / Follow-up, no paid; back to pending goes', () => {
    const off = row(1000, 0, 0);
    expect(commissionEdit(row(1000, 1000, 0), off, { status: 'cancelled' })).toEqual(CLOSED('cancelled'));
    expect(commissionEdit(off, off, { status: 'cancelled', sequence: 'first' })).toEqual(CLOSED('cancelled'));
    expect(commissionEdit(off, off, { status: 'refunded', payoutStatus: 'paid' })).toEqual(CLOSED('refunded'));
    expect(commissionEdit(row(0, 0, 0), row(0, 0, 0), { status: 'cancelled', payoutStatus: 'paid' })).toEqual(CLOSED('cancelled'));
    expect(commissionEdit(off, off, { status: 'cancelled', payoutStatus: 'pending' })).toEqual({ body: { commission_amount: 0, session_amount: 1000, payout_status: 'pending' } });
  });

  test('a no-show and a refund request are like any other', () => {
    ['no_show', 'refund_request'].forEach((status) => expect(commissionEdit(row(1000, 700, 300), row(1000, 600, 400), { status }).body).toBeTruthy());
  });

  test('today’s API, the whole ₹4,500 on the first session: refused, because nothing sent would be saved as shown', () => {
    const first = row(4500, 900, 1800);
    [[row(4500, 1000, 3500), {}], [first, { payoutStatus: 'paid' }], [first, { payoutStatus: 'pending' }], [first, { sequence: 'first' }]].forEach(([typed, change]) => {
      expect(commissionEdit(typed, first, { status: 'completed', ...change }).problem).toMatch(/don’t add up/);
    });
  });

  test('typed amounts that do not add up, or a box that was emptied, are refused', () => {
    expect(commissionEdit(row(1000, 700, 400), row(1000, 600, 400)).problem).toMatch(/must add up/);
    expect(commissionEdit(row(1000, '', 400), row(1000, 600, 400)).problem).toBe('Enter valid amount values before saving');
  });
});

test('it may have worked all the same: no answer, a gateway, an answer nobody can read; never koott-b’s own refusal', () => {
  [{ status: 0 }, { status: 408 }, { status: 502 }, { status: 504, body: { message: 'Endpoint request timed out' } }, { status: 200, code: 'invalid_json' }]
    .forEach((e) => expect(noClearAnswer(e)).toBe(true));
  [{ status: 500, body: { success: false } }, { status: 409 }, { status: 400, body: { success: false } }].forEach((e) => expect(noClearAnswer(e)).toBe(false));
});
