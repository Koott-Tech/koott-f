/** @jest-environment jsdom */
// An unknown amount is a dash and never ₹0 (story 5.8): Therapist Earnings, whose list koott-b answers
// without working anything out, and the sentence under a therapist's sessions.
import { fireEvent, render, screen } from '@testing-library/react';

const mockApi = {};
jest.mock('../../../lib/api/staff', () => ({ financeApi: new Proxy({}, { get: (_t, name) => (...a) => mockApi[name](...a) }) }));
const mockStable = { showError: jest.fn(), showSuccess: jest.fn() };
const mockRouter = { push: jest.fn(), back: jest.fn() };
const mockSearch = new URLSearchParams();
jest.mock('../../../contexts/NotificationContext', () => ({ useNotification: () => mockStable }));
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter, useParams: () => ({ psychologistId: 'p1' }), useSearchParams: () => mockSearch }));
jest.mock('../../../components/admin/kit/RangePresetPicker', () => ({ __esModule: true, default: () => null }));

const NOTHING = { total_sessions: null, total_sessions_finance: null, upcoming_sessions: null, pending_sessions: null, completed_sessions: null, total_revenue: null, pending_payout: null, not_due_payout: null, payout_not_due: null, total_commission_to_company: null, monthly_breakdown: [] };
const doctor = (more) => ({
  psychologist_id: 'p1', is_fast_list: true, psychologist: { first_name: 'Nila', last_name: 'Sample' }, individual_session_price: 1500, commission_amounts: {},
  doctor_commission_first_session: 0, doctor_commission_followup: 0, rates_on_sheet: [], doctor_commission_couple: null, doctor_commission_first_session_package: null,
  doctor_commission_followup_package: null, doctor_commission_packages: {}, package_commissions: [], package_prices: [], ...NOTHING, ...more,
});

beforeEach(() => {
  global.CSS = global.CSS || { escape: (s) => s };
  global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});

const details = async (more) => {
  mockApi.getCommissions = jest.fn(() => Promise.resolve({ success: true, data: { commissions: [doctor(more)] } }));
  const Page = require('../doctors/page').default;
  render(<Page />);
  fireEvent.keyDown(await screen.findByRole('button', { name: /actions/i }), { key: 'Enter' });
  fireEvent.click(await screen.findByRole('menuitem', { name: "View Details" }));
  await screen.findByText('Revenue Statistics');
};
const beside = (label) => screen.getByText(label).nextSibling.textContent;

test('nothing worked out and no rate entered: dashes, and no ₹0 anywhere', async () => {
  await details();
  expect(['Total Revenue:', 'Pending Payout:', 'Not Yet Due:', 'Company Earnings:', 'Upcoming:', 'Completed:', 'Total:'].map(beside)).toEqual(Array(7).fill('—'));
  expect(beside('Couple Session (Therapist gets)')).toBe('—');
  expect(document.body.textContent).not.toMatch(/₹0(?![\d,.])|NaN|null|undefined/);
}, 20000); // the first one here loads the page

test('a typed 0 and a real 0 stay ₹0; what is known is shown', async () => {
  await details({ rates_on_sheet: ['doctor_commission_first_session'], doctor_commission_couple: 0, commission_amounts: { package_3: 600 }, total_revenue: 12000, pending_payout: 0, not_due_payout: 900, total_commission_to_company: 4000, completed_sessions: 0 });
  expect(['Total Revenue:', 'Pending Payout:', 'Not Yet Due:', 'Company Earnings:', 'Completed:'].map(beside)).toEqual(['₹12,000', '₹0', '₹900', '₹4,000', '0']);
  expect(beside('Couple Session (Therapist gets)')).toBe('₹0');
  expect(document.body.textContent).toContain('Company₹600');
});

test.each([
  ['first typed as 0, follow-up entered by nobody', { rates_on_sheet: ['doctor_commission_first_session'] }, ['₹0', '—']],
  ['worked out from Koott’s part, which takes the whole price', { commission_amounts: { individual: 1500 } }, ['₹0', '₹0']],
])('the two single rates: %s', async (_, more, shown) => {
  await details(more);
  const window_ = screen.getByText('Couple Session (Therapist gets)').parentElement.parentElement;
  expect([...window_.children].slice(0, 2).map((el) => el.lastElementChild.textContent)).toEqual(shown);
});

test('an older koott-b without rates_on_sheet: its figures as before', async () => {
  await details({ rates_on_sheet: undefined, doctor_commission_first_session: 900 });
  expect(document.body.textContent).toContain('₹900');
  expect(document.body.textContent).toContain('₹0');
});

test.each([
  ['the parts make the whole', { gross_revenue: 3000, doctor_earnings: 1800, company_earnings: 1200 }, 'Therapist + Company always reconciles'],
  ['with a part not yet divided', { gross_revenue: 3000, doctor_earnings: 600, company_earnings: 400, not_split_amount: 2000 }, 'Therapist + Company + Not yet divided always reconciles'],
  ['a cancelled session keeps its price', { gross_revenue: 4500, doctor_earnings: 1800, company_earnings: 1200, cancelled_sessions: 1 }, null],
])('the sentence under the sessions: %s', async (_, summary, words) => {
  const session = { session_id: 's1', session_date: '2026-12-08', client_name: 'Made Up', status: 'completed', session_type: 'individual', session_amount: 3000, doctor_amount: 1800, company_amount: 1200, payout_status: 'pending' };
  mockApi.getDoctorFinanceProfile = jest.fn(() => Promise.resolve({ success: true, data: { doctor: { name: 'Nila Sample' }, summary, sessions: [session] } }));
  const Page = require('../doctors/[psychologistId]/page').default;
  render(<Page />);
  const note = (await screen.findByText(/Each session of a package/)).textContent;
  if (words) expect(note).toContain(words);
  else expect(note).not.toContain('reconciles');
}, 20000);
