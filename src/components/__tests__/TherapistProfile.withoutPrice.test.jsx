/** @jest-environment jsdom */
// The ads page's therapist (/lp/<slug>): a plan without a price is not offered. Everyone here is made up.
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import TherapistProfile from '../TherapistProfile';

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), prefetch: jest.fn() }) }));
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const ONE = { id: 'k1', package_type: 'individual', session_count: 1, price: 0, name: 'Single Session' };
const THREE = { id: 'k3', package_type: 'package_3', session_count: 3, price: 3300 };
const show = async (packages) => {
  window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  globalThis.fetch = jest.fn((url) => Promise.resolve({ ok: true, status: 200, json: async () => ({ success: true, data: String(url).includes('/packages') ? { packages } : {} }) }));
  render(<TherapistProfile therapist={{ id: 't1', name: 'Asha Sample', designation: 'Psychologist', price: 0 }} bookHref="/book/asha" />);
  await waitFor(() => expect(globalThis.fetch.mock.calls.some(([u]) => String(u).includes('/packages'))).toBe(true));
};

test('the priced package only', async () => {
  await show([ONE, THREE]);
  expect(await screen.findByText('Package of 3 sessions')).toBeInTheDocument();
  expect(screen.queryByText('Single session')).toBeNull();
  expect(document.body.textContent).not.toMatch(/₹0(?![\d,])/);
});

test('none left: no plan step, as with no plans', async () => {
  await show([ONE]);
  expect(screen.queryByText('Choose a package')).toBeNull();
  expect(document.body.textContent).not.toMatch(/₹0(?![\d,])/);
});
