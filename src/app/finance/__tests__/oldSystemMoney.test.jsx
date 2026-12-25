/** @jest-environment jsdom */
// Story 2.1: what the old system never noted (Razorpay's payouts, TDS paid to the government) is
// told apart, never as money that is still owed; without copied rows the pages are as before.
import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';

const mockApi = {};
const mockAuth = { user: { id: 'u' }, isAuthenticated: () => true, hasRole: () => true, isLoading: false };
const mockRouter = { push: jest.fn() };
jest.mock('../../../lib/api/staff', () => ({
  financeApi: new Proxy({}, { get: (_t, name) => () => Promise.resolve({ success: true, data: mockApi[name] ?? null }) }),
  cachedRequest: (_key, fn) => Promise.resolve().then(fn),
}));
jest.mock('../../../contexts/AuthContext', () => ({ useAuth: () => mockAuth }));
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter, usePathname: () => '/finance' }));

import RazorpaySettlementPanel from '../../../components/finance/RazorpaySettlement';
import BalanceSheetPage from '../balance-sheet/page';
import TdsPage from '../tds/page';

const text = () => document.body.textContent.replace(/\s+/g, ' ');

describe('Razorpay settlements', () => {
  const SUMMARY = { ready: true, collected_via_razorpay: 1300000, settled_received: 0, settled_gross: 0, fees_recorded: 0, still_with_razorpay: 65433, recent: [] };
  test.each([
    [{ count: 812, amount: 1234567, until: '2027-01-10' }, null, '—', 'Not known yet. How much Razorpay still held of 812 payments of the old system (₹12,34,567) has not been entered.'],
    [{ count: 1, amount: 1500, until: '2027-01-10' }, null, '—', 'Not known yet. How much Razorpay still held of 1 payment of the old system (₹1,500) has not been entered.'],
    [null, 65433, '₹65,433', 'Not yet paid out to us'],
    [undefined, 65433, '₹65,433', 'Not yet paid out to us'],
    [null, 0, '₹0', 'Not yet paid out to us'],
  ])('%j, %j', async (from_old_system, still_with_razorpay, shown, hint) => {
    mockApi.getRazorpaySettlementSummary = { ...SUMMARY, still_with_razorpay, from_old_system };
    render(<RazorpaySettlementPanel compact />);
    const tile = (await screen.findByText(hint)).parentElement;
    expect(await within(tile).findByText(shown)).toBeInTheDocument();
  });
});

describe('TDS', () => {
  const month = (m, more) => ({ month: m, payouts: 3, gross: 150000, tds: 15000, deposited: 0, outstanding: 0, due: '2027-01-07', status: 'due', deposits: [], ...more });
  const page = (more) => ({
    label: 'FY 2026-27', deposits_ready: true, quarters: [], next_due: null, overdue_count: 0, totals: { gross: 300000, tds: 30000, deposited: 0, outstanding: 15000 },
    months: [month('2026-11', { status: 'old', old_tds: 15000, old_tds_open: 15000 }), month('2026-12', { outstanding: 15000 })], ...more,
  });

  test('a month of the old system asks to be checked, is not overdue, and takes a payment', async () => {
    mockApi.getTds = page({ from_old_system: { tds: 15000, open: 15000, payouts: 3, until: '2026-12-01' } });
    render(<TdsPage />);
    const old = (await screen.findByText('Old system, please check')).closest('tr');
    expect(text()).toContain('₹15,000 of TDS was deducted in the old system, which did not note what was paid to the government. Check it once. Record a payment for the month where it was paid.');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(within(old).queryByText(/Jan/)).toBeNull(); // no day it is due by
    expect(within(old).getByRole('button', { name: 'Record payment' })).toBeInTheDocument();
  });

  test.each([[null], [undefined], [{ tds: 15000, open: 0, payouts: 3, until: '2026-12-01' }]])('nothing open from the old system (%j): no notice', async (from_old_system) => {
    mockApi.getTds = page({ from_old_system });
    render(<TdsPage />);
    await screen.findByText('Due');
    expect(text()).not.toContain('deducted in the old system');
  });
});

describe('Balance sheet', () => {
  const SHEET = {
    as_of: '2026-12-24', ready: { manual_items: false }, cash_bank_entered: false, equity: [], liabilities: { current: [], non_current: [] }, assets: { current: [], non_current: [] }, fixed_assets: [],
    totals: { equity: 0, non_current_liabilities: 0, current_liabilities: 0, equity_and_liabilities: 0, non_current_assets: 0, current_assets: 0, assets: 0, difference: 0 },
  };
  const razorpay = { count: 812, amount: 1234567 };
  const tds = { payouts: 31, amount: 45000 };
  test.each([
    [{ razorpay, tds }, 'Not in this sheet: ₹12,34,567 from 812 Razorpay payments and ₹45,000 of TDS from 31 payouts of the old system, which did not note what was paid out.'],
    [{ razorpay: { count: 0, amount: 0 }, tds }, 'Not in this sheet: ₹45,000 of TDS from 31 payouts of the old system, which did not note what was paid out.'],
    [{ razorpay: null, tds: null }, null],
    [null, null],
    [undefined, null],
  ])('%j', async (not_tracked, sentence) => {
    mockApi.getBalanceSheet = { ...SHEET, not_tracked };
    render(<BalanceSheetPage />);
    await screen.findByText(/Balance Sheet as at/);
    if (sentence) expect(text()).toContain(sentence);
    else expect(text()).not.toContain('Not in this sheet');
  });

  const lines = { current: [{ name: 'Receivable from Razorpay', amount: null, computed: true }], non_current: [] };
  test.each([
    ['what Razorpay held is not known', { current_assets: null, assets: null, difference: null }, lines, /match is not known/, [/Balanced/, /differ by/]],
    ['known, and both sides agree', {}, SHEET.assets, /Balanced/, [/not known/, /differ by/]],
    ['known, and they differ', { difference: 940 }, SHEET.assets, /differ by ₹940/, [/not known/, /Balanced/]],
  ])('%s', async (_, totals, assets, says, never) => {
    mockApi.getBalanceSheet = { ...SHEET, ready: { manual_items: true }, assets, totals: { ...SHEET.totals, ...totals } };
    render(<BalanceSheetPage />);
    await screen.findByText(/Balance Sheet as at/);
    expect(text()).toMatch(says);
    never.forEach((x) => expect(text()).not.toMatch(x));
    if (totals.difference === null) ['Current assets', 'Receivable from Razorpay', 'Total assets'].forEach((name) => expect(screen.getByText(name).closest('tr').cells[1]).toHaveTextContent('—'));
  });
});
