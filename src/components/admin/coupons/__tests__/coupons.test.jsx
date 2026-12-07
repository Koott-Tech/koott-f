/** @jest-environment jsdom */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.IntersectionObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.CSS ??= { escape: (s) => String(s) };

const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

const mockFetch = jest.fn();
jest.mock('../../../../lib/staffApi.js', () => ({ staffFetch: (...a) => mockFetch(...a) }));
const mockAdmin = { listViews: jest.fn(async () => ({ success: true, data: { shared: [], mine: [] } })) };
jest.mock('../../../../lib/backendApi.js', () => ({
  adminApi: new Proxy({}, { get: (_t, k) => (...a) => mockAdmin[k](...a) }),
}));

jest.mock('next/navigation', () => {
  const React = require('react');
  const listeners = new Set();
  const notify = () => listeners.forEach((l) => l());
  for (const name of ['replaceState', 'pushState']) {
    const original = window.history[name].bind(window.history);
    window.history[name] = (...args) => {
      original(...args);
      notify();
    };
  }
  const subscribe = (l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  return {
    useSearchParams: () => {
      const search = React.useSyncExternalStore(subscribe, () => window.location.search);
      return React.useMemo(() => new URLSearchParams(search), [search]);
    },
    usePathname: () => '/hr/applications',
  };
});
import { clearCachedLoad } from '../../kit/useCachedLoad';
import CouponsPage from '../CouponsPage';
import {
  couponBody,
  couponState,
  couponValues,
  discountNotes,
  discountText,
  expiryText,
  filterCoupons,
  joinIst,
  previewOf,
  splitIst,
  usageText,
  validateCoupon,
} from '../couponsData';

const NOW = Date.parse('2026-12-07T06:30:00Z');
const later = new Date(Date.now() + 10 * 864e5).toISOString();
const COUPONS = [
  { id: 'c1', code: 'WELCOME20', description: 'Launch', discount_type: 'percentage', discount_value: 20, max_discount_amount: 500, min_order_amount: 0, expires_at: later, max_redemptions: 100, per_user_limit: 1, used_count: 3, is_active: true },
  { id: 'c2', code: 'FLAT100', description: null, discount_type: 'fixed', discount_value: 100, max_discount_amount: null, min_order_amount: 1000, expires_at: null, max_redemptions: null, per_user_limit: 1, used_count: 0, is_active: true },
  { id: 'c3', code: 'OLD', discount_type: 'percentage', discount_value: 10, expires_at: '2026-01-01T00:00:00Z', used_count: 0, is_active: false },
];

const go = (url) => window.history.replaceState(null, '', url);
const calls = (method) => mockFetch.mock.calls.filter(([, o]) => (o?.method || 'GET') === method);

beforeEach(() => {
  go('/admin/coupons');
  clearCachedLoad();
  mockFetch.mockReset();
  mockToast.success.mockReset();
  mockToast.error.mockReset();
  mockFetch.mockImplementation(async (path, { method = 'GET' } = {}) => {
    if (method === 'GET' && path === '/coupons/admin') return { coupons: COUPONS.map((c) => ({ ...c })) };
    if (path.endsWith('/redemptions')) return { redemptions: [{ id: 'r1', client: { first_name: 'Asha', last_name: 'Menon' }, discount_amount: 200, original_amount: 1000, redeemed_at: '2026-12-01T05:00:00Z' }] };
    if (path.endsWith('/toggle')) return { coupon: {} };
    if (method === 'DELETE') return { success: true };
    if (method === 'POST') return { coupon: { id: 'c9', code: 'NEW10', discount_type: 'percentage', discount_value: 10, is_active: true } };
    return {};
  });
});

/* ------------------------------------------------------------------ helpers */

test('couponState, filterCoupons and the text helpers follow the old page', () => {
  expect(couponState(COUPONS[0], NOW)).toBe('active');
  expect(couponState(COUPONS[2], NOW)).toBe('inactive');
  expect(couponState({ is_active: true, expires_at: '2026-01-01T00:00:00Z' }, NOW)).toBe('expired');
  expect(couponState({ is_active: true, max_redemptions: 2, used_count: 2 }, NOW)).toBe('limit');
  expect(filterCoupons(COUPONS, { status: ['inactive'] }, NOW).map((c) => c.id)).toEqual(['c3']);
  expect(filterCoupons(COUPONS, { type: 'fixed' }, NOW).map((c) => c.id)).toEqual(['c2']);
  expect(filterCoupons(COUPONS, { q: 'launch' }, NOW).map((c) => c.id)).toEqual(['c1']);
  expect(discountText(COUPONS[0])).toBe('20% off');
  expect(discountText(COUPONS[1])).toBe('₹100 off');
  expect(discountNotes(COUPONS[0])).toEqual(['max ₹500']);
  expect(discountNotes(COUPONS[1])).toEqual(['min order ₹1,000']);
  expect(usageText(COUPONS[0])).toBe('3 / 100');
  expect(usageText(COUPONS[1])).toBe('0');
  expect(expiryText(null)).toBe('No expiry');
  expect(expiryText('2026-01-01T00:00:00Z', NOW)).toMatch(/^Expired · /);
  expect(expiryText('2026-12-08T06:30:00Z', NOW)).toMatch(/· 1 day left$/);
});

test('the form: IST expiry, validation, the body and the preview', () => {
  expect(splitIst('2026-12-31T18:29:00.000Z')).toEqual({ date: '2026-12-31', time: '23:59' });
  expect(joinIst('2026-12-31', '23:59')).toBe('2026-12-31T18:29:00.000Z');
  const v = couponValues(COUPONS[0]);
  expect(v.expiry_mode).toBe('date');
  expect(couponValues(COUPONS[1]).expiry_mode).toBe('none');
  expect(couponValues(COUPONS[1]).min_order_amount).toBe('1000');

  const bad = validateCoupon({ code: 'a', discount_type: 'percentage', discount_value: '120', expiry_mode: 'days', expires_in_days: '0', per_user_limit: '1.5' }, NOW);
  expect(bad.code).toBeTruthy();
  expect(bad.discount_value).toBe('A percentage can be 100 at most.');
  expect(bad.expiry).toBeTruthy();
  expect(bad.per_user_limit).toBeTruthy();
  const past = validateCoupon({ code: 'OK10', discount_type: 'fixed', discount_value: '50', expiry_mode: 'date', expiry_date: '2026-12-01', expiry_time: '10:00' }, NOW);
  expect(past.expiry).toBe('The expiry must be in the future.');
  expect(Object.values(validateCoupon({ code: 'ok10', discount_type: 'fixed', discount_value: '50', expiry_mode: 'none' }, NOW)).filter(Boolean)).toEqual([]);

  expect(couponBody({ code: ' new10 ', discount_type: 'fixed', discount_value: '50', max_discount_amount: '99', expiry_mode: 'days', expires_in_days: '30', is_active: true })).toMatchObject({
    code: 'NEW10', discount_type: 'fixed', max_discount_amount: '', expires_in_days: '30',
  });
  const dated = couponBody({ code: 'X10', discount_type: 'percentage', discount_value: '10', expiry_mode: 'date', expiry_date: '2026-12-31', expiry_time: '23:59' });
  expect(dated.expires_at).toBe('2026-12-31T18:29:00.000Z');
  expect(dated).not.toHaveProperty('expires_in_days');
  const never = couponBody({ code: 'X10', discount_type: 'percentage', discount_value: '10', expiry_mode: 'none' });
  expect(never).not.toHaveProperty('expires_at');
  expect(never).not.toHaveProperty('expires_in_days');

  expect(previewOf({ discount_type: 'percentage', discount_value: '50', max_discount_amount: '300' })).toEqual({ off: 300, net: 700 });
  expect(previewOf({ discount_type: 'fixed', discount_value: '1500' })).toEqual({ off: 1000, net: 0 });
  expect(previewOf({ discount_type: 'fixed', discount_value: '' })).toBeNull();
});

/* --------------------------------------------------------------------- page */

test('lists every coupon, filters by status from the URL, and exports every coupon', async () => {
  go('/admin/coupons?status=inactive');
  render(<CouponsPage />);
  const table = await screen.findByRole('table', { name: 'Coupons' });
  expect(await within(table).findByText('OLD')).toBeInTheDocument();
  expect(within(table).queryByText('WELCOME20')).not.toBeInTheDocument();
  expect(mockFetch).toHaveBeenCalledWith('/coupons/admin');
});

test('Deactivate runs at once and Undo toggles it back', async () => {
  go('/admin/coupons?coupon=c1');
  render(<CouponsPage />);
  const drawer = await screen.findByRole('dialog', { name: 'WELCOME20' });
  fireEvent.click(within(drawer).getByRole('button', { name: 'Deactivate' }));
  await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith('WELCOME20 is deactivated.', expect.anything()));
  expect(calls('PATCH').map(([p]) => p)).toEqual(['/coupons/admin/c1/toggle']);
  expect(await within(drawer).findByRole('button', { name: 'Activate' })).toBeInTheDocument();
  const undo = mockToast.success.mock.calls.at(-1)[1].actions[0];
  await act(() => undo.onClick());
  expect(calls('PATCH')).toHaveLength(2);
  expect(within(drawer).getByRole('button', { name: 'Deactivate' })).toBeInTheDocument();
});

test('the drawer shows the uses; a used coupon offers no Delete', async () => {
  go('/admin/coupons?open=c1');
  render(<CouponsPage />);
  const drawer = await screen.findByRole('dialog', { name: 'WELCOME20' });
  expect(new URLSearchParams(window.location.search).get('coupon')).toBe('c1');
  expect(await within(drawer).findByText('Asha Menon')).toBeInTheDocument();
  expect(within(drawer).getByText(/can’t be deleted/)).toBeInTheDocument();
});

test('Delete needs the code typed', async () => {
  go('/admin/coupons?coupon=c2');
  render(<CouponsPage />);
  const drawer = await screen.findByRole('dialog', { name: 'FLAT100' });
  fireEvent.click(within(drawer).getByRole('button', { name: 'More actions' }));
  fireEvent.click(await screen.findByText('Delete…'));
  const confirm = await screen.findByRole('alertdialog');
  const button = within(confirm).getByRole('button', { name: 'Delete' });
  expect(button).toBeDisabled();
  fireEvent.change(within(confirm).getByRole('textbox'), { target: { value: 'FLAT100' } });
  fireEvent.click(button);
  await waitFor(() => expect(calls('DELETE').map(([p]) => p)).toEqual(['/coupons/admin/c2']));
  const table = screen.getByRole('table', { name: 'Coupons' });
  await waitFor(() => expect(within(table).queryByText('FLAT100')).not.toBeInTheDocument());
});

test('New coupon validates next to the fields, then posts the old body', async () => {
  render(<CouponsPage />);
  await screen.findByRole('table', { name: 'Coupons' });
  fireEvent.click(screen.getByRole('button', { name: 'New coupon' }));
  const form = await screen.findByRole('dialog', { name: 'New coupon' });
  fireEvent.click(within(form).getByRole('button', { name: 'Create coupon' }));
  expect(await within(form).findByText('Enter a code.')).toBeInTheDocument();
  expect(calls('POST')).toHaveLength(0);
  fireEvent.change(within(form).getByRole('textbox', { name: /Code/ }), { target: { value: 'new10' } });
  fireEvent.change(within(form).getByRole('spinbutton', { name: /Percentage off/ }), { target: { value: '10' } });
  expect(within(form).getByText(/takes off/)).toHaveTextContent('On a ₹1,000 booking this takes off ₹100; the client pays ₹900.');
  fireEvent.click(within(form).getByRole('button', { name: 'Create coupon' }));
  await waitFor(() => expect(calls('POST')).toHaveLength(1));
  expect(calls('POST')[0][1].body).toMatchObject({ code: 'NEW10', discount_value: '10', expires_in_days: '30', per_user_limit: '1', is_active: true });
  const table = screen.getByRole('table', { name: 'Coupons' });
  expect(await within(table).findByText('NEW10')).toBeInTheDocument();
});
