/** @jest-environment node */
// Story 5.5: a payout receipt adds up to the sessions being paid, no-shows with them.
import { buildReceiptRowsFromProfile, buildReceiptRowsFromSessions } from '@/lib/payoutReceipt';

const total = (rows) => rows.reduce((n, r) => n + Number(r.amount), 0);

test('no-shows and paise are in the total', () => {
  const rows = buildReceiptRowsFromSessions([
    { status: 'completed', is_first_session: false, doctor_wallet: 600.5 },
    { status: 'no_show', is_first_session: false, doctor_wallet: 600.5 },
    { status: 'completed', is_first_session: false, is_couple: true, doctor_wallet: 900 },
  ]);
  expect(rows).toEqual([
    { type: 'Individual Follow Up', number: '2', unitPrice: '600.5', amount: '1201' },
    { type: 'Couple Follow Up', number: '1', unitPrice: '900', amount: '900' },
  ]);
});

test('more than six rates still add up to every session', () => {
  const sessions = Array.from({ length: 9 }, (_, i) => ({ status: 'completed', payout_status: 'pending', is_first_session: false, doctor_wallet: 500 + i, doctor_amount: 500 + i }));
  for (const rows of [buildReceiptRowsFromSessions(sessions), buildReceiptRowsFromProfile({ sessions }, 'payoutReceipt')]) {
    expect(rows).toEqual([{ type: 'Individual Follow Up', number: '9', unitPrice: '', amount: '4536' }]);
    expect(total(rows)).toBe(4536);
  }
});

test('the Receipts page takes a no-show that is due, and not one that is not', () => {
  const s = (status, payout_status) => ({ status, payout_status, is_first_session: false, doctor_amount: 600 });
  const rows = buildReceiptRowsFromProfile({ sessions: [s('completed', 'pending'), s('no_show', 'pending'), s('no_show', 'not_due'), s('booked', 'not_due')] }, 'payoutReceipt');
  expect(rows).toEqual([{ type: 'Individual Follow Up', number: '2', unitPrice: '600', amount: '1200' }]);
});

test('a ₹0 session has its row, so the receipt’s numbers add up to the sessions paid', () => {
  const rows = buildReceiptRowsFromSessions([
    { status: 'completed', is_first_session: false, doctor_wallet: 600 },
    { status: 'completed', is_first_session: false, doctor_wallet: 0 },
  ]);
  expect(rows).toEqual([
    { type: 'Individual Follow Up', number: '1', unitPrice: '600', amount: '600' },
    { type: 'Individual Follow Up', number: '1', unitPrice: '0', amount: '0' },
  ]);
});
