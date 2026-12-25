/** @jest-environment jsdom */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MoneyCard } from '../MoneyCard';

// Story 3.8: the account screens' money card (Payments; Refunds in 3.9).

const mark = <svg data-testid="mark" />;

test('amount, status in words with its mark, reference with copy, when, note and View Details', async () => {
  const open = jest.fn();
  const writeText = jest.fn().mockResolvedValue();
  Object.assign(navigator, { clipboard: { writeText } });
  render(
    <MoneyCard amount="₹1,500" status={{ label: 'Paid', icon: mark }} reference="order_Pq7X" copyValue="order_Pq7X"
      copyLabel="Copy the payment id" when="2 Dec 2026, 12:30 PM" note="1 session · Meera Nair" onViewDetails={open} />,
  );
  const card = screen.getByRole('article');
  expect(within(card).getByText('₹1,500')).toBeInTheDocument();
  expect(within(card).getByText('Paid')).toBeInTheDocument();
  expect(within(card).getByTestId('mark')).toBeInTheDocument();
  expect(within(card).getByText('order_Pq7X')).toBeInTheDocument();
  expect(within(card).getByText('2 Dec 2026, 12:30 PM')).toBeInTheDocument();
  expect(within(card).getByText('1 session · Meera Nair')).toBeInTheDocument();
  await act(async () => { fireEvent.click(within(card).getByRole('button', { name: 'Copy the payment id' })); });
  expect(writeText).toHaveBeenCalledWith('order_Pq7X');
  expect(within(card).getByRole('button', { name: 'Copied' })).toBeInTheDocument();
  fireEvent.click(within(card).getByRole('button', { name: 'View Details' }));
  expect(open).toHaveBeenCalledTimes(1);
});

test('no note, no rule; no onViewDetails, no rail; copyValue defaults to the reference', async () => {
  const writeText = jest.fn().mockResolvedValue();
  Object.assign(navigator, { clipboard: { writeText } });
  const { container } = render(<MoneyCard amount="₹999" status={{ label: 'Refunded', icon: mark }} reference="ABC123" when="1 Nov 2026, 9:00 AM" />);
  expect(screen.queryByRole('button', { name: 'View Details' })).not.toBeInTheDocument();
  expect(container.querySelector('p')).toBeNull();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Copy the id' })); });
  expect(writeText).toHaveBeenCalledWith('ABC123');
});

test('no amount: the reference stands beside the status, and nothing is written as an amount', () => {
  render(<MoneyCard status={{ label: 'In progress', icon: mark }} reference="ABC123" when="10 Dec 2026" note="A sentence." />);
  expect(screen.getByRole('article').textContent).toBe('ID:ABC123In progress10 Dec 2026A sentence.');
});
