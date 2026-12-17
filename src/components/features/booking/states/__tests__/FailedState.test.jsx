/** @jest-environment jsdom */
/**
 * Story 4.3, requirements 2, 4 and 5: Booking's Failed state as Figma 10280:31873
 * draws it. One action only, the sticky "Try again" (no "Use another payment
 * method", no "Change time or plan"); the slot card with the date and time, the
 * plan, the paid price and the struck full price; the hold strip "No worries! We
 * are holding your slot for mm:ss" only while the count is above 00:00. The
 * /payment/failure page (retryHref) has the same look, without the card or strip.
 */
import '@testing-library/jest-dom';
import { createRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { FailedState } from '../FailedState';

const FLOW = {
  slotText: 'Tue, 8 Dec · 3:00 PM', planText: '3 session pack', price: '₹3,999', wasPrice: '₹4,500',
};

test('the flow: one button, "Try again", and it retries', () => {
  const onRetry = jest.fn();
  render(<FailedState {...FLOW} heldLeft="09:42" onRetry={onRetry} />);
  const buttons = screen.getAllByRole('button');
  expect(buttons).toHaveLength(1);
  expect(buttons[0]).toHaveTextContent('Try again');
  expect(screen.queryByText(/another payment method/i)).toBeNull();
  expect(screen.queryByText(/change time or plan/i)).toBeNull();
  fireEvent.click(buttons[0]);
  expect(onRetry).toHaveBeenCalledTimes(1);
});

test('Figma\'s heading and note; the red icon is gone', () => {
  const { container } = render(<FailedState {...FLOW} heldLeft="" onRetry={() => {}} />);
  expect(screen.getByRole('heading', { level: 1, name: 'Payment didn’t go through' })).toBeInTheDocument();
  expect(screen.getByText('No money was taken. If your bank deducted anything, it is usually returned within 5 to 7 working days.')).toBeInTheDocument();
  expect(container.innerHTML).not.toMatch(/#D74745/i);
});

test('the slot card: date and time, the plan, the paid price and the struck full price', () => {
  const { container } = render(<FailedState {...FLOW} heldLeft="" onRetry={() => {}} />);
  const card = container.querySelector('[data-failed-slot]');
  expect(card).toHaveTextContent('Tue, 8 Dec · 3:00 PM');
  expect(card).toHaveTextContent('3 session pack');
  expect(card).toHaveTextContent('₹3,999');
  const was = card.querySelector('s');
  expect(was).toHaveTextContent('₹4,500');
});

test('no struck price when there is nothing off', () => {
  const { container } = render(<FailedState {...FLOW} wasPrice="" heldLeft="" onRetry={() => {}} />);
  expect(container.querySelector('[data-failed-slot] s')).toBeNull();
});

test('the hold strip while the count runs: Figma\'s words and the count', () => {
  const { container } = render(<FailedState {...FLOW} heldLeft="09:42" onRetry={() => {}} />);
  const strip = container.querySelector('[data-hold-strip]');
  expect(strip).toHaveTextContent(/^No worries! We are holding your slot for\s*09:42$/);
  expect(screen.queryByText(/We are holding your slot$/)).toBeNull(); // the old box's words
});

test.each([[''], [null], [undefined]])('no strip when the count is %p (00:00, or no slotHeldUntil)', (left) => {
  const { container } = render(<FailedState {...FLOW} heldLeft={left} onRetry={() => {}} />);
  expect(container.querySelector('[data-hold-strip]')).toBeNull();
  expect(screen.queryByText(/holding your slot/)).toBeNull();
  // The card stays.
  expect(container.querySelector('[data-failed-slot]')).toHaveTextContent('Tue, 8 Dec · 3:00 PM');
});

test('while checkout starts the button says so and is disabled', () => {
  render(<FailedState {...FLOW} heldLeft="09:42" paying onRetry={() => {}} />);
  expect(screen.getByRole('button', { name: 'Starting payment…' })).toBeDisabled();
});

test('the heading takes focus from code (3.11): tabIndex -1 and the ref', () => {
  const ref = createRef();
  render(<FailedState {...FLOW} heldLeft="" onRetry={() => {}} headingRef={ref} />);
  expect(ref.current).toBe(screen.getByRole('heading', { level: 1 }));
  expect(ref.current).toHaveAttribute('tabindex', '-1');
});

test('the page (/payment/failure): one "Try again" link, no card, no strip', () => {
  const { container } = render(<FailedState retryHref="/book/meera-nair" />);
  expect(screen.getByRole('link', { name: 'Try again' })).toHaveAttribute('href', '/book/meera-nair');
  expect(screen.queryByRole('button')).toBeNull();
  expect(container.querySelector('[data-failed-slot]')).toBeNull();
  expect(container.querySelector('[data-hold-strip]')).toBeNull();
});
