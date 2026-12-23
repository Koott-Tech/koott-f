/** @jest-environment jsdom */
// Story 5.3, criterion 13: the salary certificate's form takes up to three named earnings of its
// own, and a saved draft brings them back. Everyone is made up.
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('../../../../lib/api/staff', () => new Proxy({}, {
  get: (_t, name) => (name === '__esModule' ? true : new Proxy({}, { get: () => async () => ({ success: true, data: [] }) })),
}));
jest.mock('../../../../contexts/AuthContext.js', () => ({ useAuth: () => ({ user: { id: 'u1', role: 'finance' }, isAuthenticated: () => true, hasRole: () => true, isLoading: false }) }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn() }), usePathname: () => '/finance/receipts', useSearchParams: () => new URLSearchParams() }));

import ReceiptsPage from '../../../../app/finance/receipts/page';
import { RECEIPT_KEYS, readReceiptItem } from '../../../../lib/receiptDrafts';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
beforeEach(() => {
  sessionStorage.clear();
  Element.prototype.scrollIntoView = jest.fn();
});
const openCertificate = async () => {
  const view = render(<ReceiptsPage />);
  fireEvent.click(await screen.findByRole('button', { name: /Salary Certificate/ }));
  await screen.findByRole('button', { name: 'Add an earning' });
  return view;
};
const add = () => screen.getByRole('button', { name: 'Add an earning' });
const fill = (n, name, amount) => {
  fireEvent.change(screen.getByLabelText(`Extra earning ${n}: name`), { target: { value: name } });
  fireEvent.change(screen.getByLabelText(`Extra earning ${n}: amount`), { target: { value: amount } });
};
const extras = () => readReceiptItem(RECEIPT_KEYS.salaryCertificateDraft)?.earnings.filter((r) => r.custom);

test('three can be added, named and removed; a fourth cannot', async () => {
  await openCertificate();
  fireEvent.click(add());
  fireEvent.click(add());
  expect(add()).toBeEnabled();
  fireEvent.click(add());
  expect(add()).toBeDisabled();
  expect(screen.getByText('The certificate has no room for another')).toBeInTheDocument();
  fireEvent.click(add());
  expect(screen.getAllByLabelText(/^Extra earning \d: name$/)).toHaveLength(3);
  // As long as the certificate has room for beside an amount.
  screen.getAllByLabelText(/^Extra earning \d: name$/).forEach((field) => expect(field).toHaveAttribute('maxlength', '28'));
  fill(1, 'Festival bonus', '500');
  fill(2, 'Night shift', '1000');
  fireEvent.click(screen.getByRole('button', { name: 'Remove extra earning 1' }));
  expect(screen.getByLabelText('Extra earning 1: name')).toHaveValue('Night shift');
  expect(add()).toBeEnabled();
});

test('a saved draft keeps them', async () => {
  const view = await openCertificate();
  fireEvent.click(add());
  fill(1, 'Festival bonus', '500');
  fireEvent.click(screen.getAllByRole('button', { name: 'Save' })[0]) ; // the page's; the second is the employee's
  await waitFor(() => expect(extras()).toEqual([{ label: 'Festival bonus', amount: '500', custom: true }]));
  view.unmount();
  await openCertificate();
  expect(screen.getByLabelText('Extra earning 1: name')).toHaveValue('Festival bonus');
  expect(screen.getByLabelText('Extra earning 1: amount')).toHaveValue(500);
});
