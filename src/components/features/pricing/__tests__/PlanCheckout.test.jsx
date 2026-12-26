/** @jest-environment jsdom */
// Story 8.2, requirement 3: what the plan checkout sheet says in each stage. The
// price is the plan's own (koott-b's number), with GST when koott-b's setting is on.
import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import { PlanCheckout, planFacts, PENDING_TEXT } from '../PlanCheckout';

const PLAN = { slug: 'care', name: 'Care Pack', price: 4500, session_count: 3, validity_days: 60 };
const base = { plan: PLAN, stage: 'review', error: '', blocked: false, purchase: null, notPaid: false, tax: null, pay: jest.fn(), close: jest.fn() };
const show = (over) => render(<PlanCheckout checkout={{ ...base, ...over }} />);
const sheet = () => screen.getByRole('dialog', { name: 'Care Pack' });

test('the facts as the data says them', () => {
  expect(planFacts(PLAN)).toEqual(['3 sessions', 'Valid for 60 days']);
  expect(planFacts({ session_count: 1, validity_days: 1 })).toEqual(['1 session', 'Valid for 1 day']);
  expect(planFacts({ session_count: null, validity_days: null })).toEqual([]);
});

test('review: the plan, its facts, the bill and one Pay at the plan\'s price', () => {
  show();
  expect(within(sheet()).getByText('3 sessions · Valid for 60 days')).toBeInTheDocument();
  expect(within(sheet()).getAllByRole('button', { name: /^Pay/ })).toHaveLength(1);
  expect(within(sheet()).getByRole('button', { name: 'Pay ₹4,500' })).toBeEnabled();
});

test('review with GST on: the tax line and Pay with it', () => {
  show({ tax: { mode: 'added', ratePercent: 18 } });
  expect(within(sheet()).getByText('Govt. Taxes')).toBeInTheDocument();
  expect(within(sheet()).getByRole('button', { name: 'Pay ₹5,310' })).toBeInTheDocument();
});

test('PRICE_NOT_SET: the message and Chat with us in place of Pay', () => {
  show({ blocked: true, error: "This plan can't be bought online right now. Chat with us to buy it." });
  expect(within(sheet()).getByRole('alert')).toHaveTextContent("This plan can't be bought online right now.");
  expect(within(sheet()).getByRole('link', { name: 'Chat with us' })).toHaveAttribute('href', expect.stringMatching(/^https:\/\/wa\.me\//));
  expect(within(sheet()).queryByRole('button', { name: /^Pay/ })).toBeNull();
});

test('paying: Pay says it is starting and can\'t be pressed twice', () => {
  show({ stage: 'paying' });
  expect(within(sheet()).getByRole('button', { name: 'Starting payment…' })).toBeDisabled();
});

test('failed: Booking\'s words and Try again', () => {
  show({ stage: 'failed' });
  expect(within(sheet()).getByRole('heading', { name: 'Payment didn’t go through' })).toBeInTheDocument();
  expect(within(sheet()).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
});

test('ready: "Your plan is ready", its end in India, Book a session and See my plans', () => {
  show({ stage: 'ready', purchase: { clientPackageId: 'cp1', expiresAt: '2027-02-06T04:30:00.000Z' } });
  expect(within(sheet()).getByRole('heading', { name: 'Your plan is ready' })).toBeInTheDocument();
  expect(within(sheet()).getByText('Valid until 06 Feb 2027')).toBeInTheDocument();
  expect(within(sheet()).getByRole('link', { name: 'Book a session' })).toHaveAttribute('href', '/book-malayali-psychologists');
  expect(within(sheet()).getByRole('link', { name: 'See my plans' })).toHaveAttribute('href', '/profile/packages');
});

test('pending (paid, not confirmed yet): never says ready', () => {
  show({ stage: 'pending' });
  expect(within(sheet()).getByRole('heading', { name: 'Payment received' })).toBeInTheDocument();
  expect(within(sheet()).getByText(PENDING_TEXT)).toBeInTheDocument();
  expect(within(sheet()).queryByText('Your plan is ready')).toBeNull();
});

test('pending, and Razorpay has not confirmed the payment (402, 5.7): the approved words, and no tick', () => {
  show({ stage: 'pending', notPaid: true });
  expect(within(sheet()).getByRole('heading', { name: 'Payment not confirmed yet' })).toBeInTheDocument();
  expect(within(sheet()).getByText('Razorpay has not confirmed this payment, so your plan is not added yet. If money left your account, we add the plan or send the money back. Please look at My plans in a few minutes before you pay again.')).toBeInTheDocument();
  expect(sheet().querySelector('.tick')).toBeNull();
  expect(within(sheet()).queryByText('Payment received')).toBeNull();
  expect(within(sheet()).getByRole('link', { name: 'See my plans' })).toHaveAttribute('href', '/profile/packages');
});

test('the tick stays for a payment that was received and for a plan that is ready', () => {
  const { unmount } = show({ stage: 'pending' });
  expect(sheet().querySelector('.tick')).not.toBeNull();
  unmount();
  show({ stage: 'ready' });
  expect(sheet().querySelector('.tick')).not.toBeNull();
});
