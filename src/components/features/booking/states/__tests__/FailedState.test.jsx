/** @jest-environment jsdom */
/**
 * The payment that failed, the one the bank has not confirmed, and Confirming, as the 31 Dec
 * design draws them (Figma 10903:8183, 8229, 8013). Only a time still held is promised.
 */
import '@testing-library/jest-dom';
import { createRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { FailedState } from '../FailedState';
import { PendingState } from '../PendingState';
import { ConfirmingState } from '../ConfirmingState';

const CARD = { initials: 'MN', when: 'Fri, 1 Jan, 7:00 PM', line: 'Meera Nair · 3 sessions', price: 3499 };

test('the flow: the held time, the booking\'s card, and "Try again"', () => {
  const onRetry = jest.fn();
  const { container } = render(<FailedState card={CARD} heldLeft="7:20" onRetry={onRetry} />);
  expect(screen.getByRole('heading', { level: 1, name: 'Let’s try that once more' })).toBeInTheDocument();
  expect(screen.getByText('The payment didn’t go through, but your time is still yours for 7:20 more. Any money taken comes back in 5 to 7 working days.')).toBeInTheDocument();
  expect(container.querySelector('[data-failed-slot]')).toHaveTextContent('Fri, 1 Jan, 7:00 PMMeera Nair · 3 sessions₹3,499');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('link', { name: /Chat with our care team/ })).toHaveAttribute('target', '_blank');
});

test.each([[''], [null], [undefined]])('nothing held (%p): no promise, and the card stays', (left) => {
  const { container } = render(<FailedState card={CARD} heldLeft={left} onRetry={() => {}} />);
  expect(screen.getByText('The payment didn’t go through. Any money taken comes back in 5 to 7 working days.')).toBeInTheDocument();
  expect(container.querySelector('[data-failed-slot]')).not.toBeNull();
});

test('while checkout starts, "Try again" cannot be pressed twice', () => {
  const onRetry = jest.fn();
  render(<FailedState card={CARD} heldLeft="7:20" paying onRetry={onRetry} />);
  fireEvent.click(screen.getByRole('button', { name: /Try again/ }));
  expect(onRetry).not.toHaveBeenCalled();
});

test('the heading takes focus from code (3.11): tabIndex -1 and the ref', () => {
  const ref = createRef();
  render(<FailedState card={CARD} onRetry={() => {}} headingRef={ref} />);
  expect(ref.current).toBe(screen.getByRole('heading', { level: 1 }));
  expect(ref.current).toHaveAttribute('tabindex', '-1');
});

test('the page (/payment/failure): "Try again" is a link, and there is no card', () => {
  const { container } = render(<FailedState retryHref="/book/meera-nair" />);
  expect(screen.getByRole('link', { name: 'Try again' })).toHaveAttribute('href', '/book/meera-nair');
  expect(container.querySelector('[data-failed-slot]')).toBeNull();
});

test('pending: not to pay again, "Check again" and "Go to home"', () => {
  const onCheck = jest.fn();
  const onHome = jest.fn();
  render(<PendingState onCheck={onCheck} onHome={onHome} />);
  expect(screen.getByRole('heading', { name: 'Your bank is taking a while' })).toBeInTheDocument();
  expect(screen.getByText(/Please don’t pay again/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
  fireEvent.click(screen.getByRole('button', { name: 'Go to home' }));
  expect([onCheck, onHome].map((f) => f.mock.calls.length)).toEqual([1, 1]);
});

test('Confirming says what is being saved, and does without what it does not know', () => {
  const { container, rerender } = render(<ConfirmingState name="Meera Nair" firstName="Meera" whenText="Friday, 7:00 PM" />);
  expect(container).toHaveTextContent('Saving Friday, 7:00 PMwith Meera. Keep this page open');
  rerender(<ConfirmingState />);
  expect(container).toHaveTextContent('Saving your bookingKeep this page open');
});
