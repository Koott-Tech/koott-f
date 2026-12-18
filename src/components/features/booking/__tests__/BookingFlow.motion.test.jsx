/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import BookingFlow from '../BookingFlow';

// D7a (MO2 gaps 9, 10): presentation only. The step body is keyed by its step and
// carries .km-swap; the sticky bar (data-k-kb-bar) stays the same element from
// Booking for to Review and slides up once (.km-sheet); its label crosses over.

let flow;
jest.mock('../useBookingFlow', () => ({ useBookingFlow: () => flow }));
jest.mock('../../../../lib/useKeyboardInset', () => ({ useKeyboardInset: () => {} }));
jest.mock('../../../../analytics', () => ({ analyticsContext: () => ({}), track: jest.fn(), trackPopup: jest.fn() }));
jest.mock('../../login/AuthModal', () => function AuthModal() { return null; });
jest.mock('../../login/PhoneOtpFlow', () => function PhoneOtpFlow() { return null; });
jest.mock('../steps/BookingForStep', () => ({ BookingForStep: () => <p>about form</p> }));
jest.mock('../steps/ReviewStep', () => ({ ReviewStep: () => <p>review rows</p> }));
jest.mock('../steps/TypeStep', () => ({ TypeStep: () => <p>types</p> }));
jest.mock('../BookingSummary', () => ({ BookingSummary: () => null }));
jest.mock('../sheets/EditSheet', () => ({ EditSheet: () => null }));
jest.mock('../sheets/CouponSheet', () => ({ CouponSheet: () => null }));
jest.mock('../sheets/ZoneSheet', () => ({ ZoneSheet: () => null }));
jest.mock('../sheets/LeaveDialog', () => ({ LeaveDialog: () => null }));
jest.mock('../sheets/WelcomeDialog', () => ({ WelcomeDialog: () => null }));
jest.mock('../../../composites/StepHeader', () => ({ StepHeader: () => null }));

const base = {
  therapist: { id: 't1', designation: 'Psychologist' },
  name: 'Asha Menon',
  tz: 'Asia/Kolkata',
  slot: { startsAt: '2026-12-20T09:30:00.000Z' },
  plan: { price: 1500 },
  kind: 'individual',
  pkgMode: false,
  step: 3,
  zoneId: 'ist',
  unit: 1500,
  tax: null,
  coupon: null,
  sessionPlace: 'online',
  sessionMode: 'video',
  aboutReady: true,
  about: {},
  someone: {},
  who: 'me',
  isAuthenticated: () => true,
  back: jest.fn(),
  pay: jest.fn(),
  continueAbout: jest.fn(),
};

const bar = () => document.querySelector('[data-k-kb-bar]');
const body = () => document.querySelector('[data-booking-flow] .km-swap');

test('Booking for → Review: the body swaps, the bar stays the same element, its label crosses over', () => {
  flow = { ...base, step: 3 };
  const { rerender } = render(<BookingFlow slug="asha" />);
  const first = bar();
  expect(first).toHaveClass('km-sheet');
  expect(screen.getByRole('button', { name: 'Continue' })).toBeInTheDocument();
  const aboutBody = body();
  expect(aboutBody).toHaveTextContent('about form');

  flow = { ...base, step: 4 };
  rerender(<BookingFlow slug="asha" />);
  expect(bar()).toBe(first);
  expect(first).toHaveAttribute('data-k-kb-bar');
  const pay = screen.getByRole('button', { name: /^Pay / });
  expect(pay.querySelector('.km-swap')).toHaveTextContent(/^Pay /);
  // A new body element (keyed by its step), fading in.
  expect(body()).not.toBe(aboutBody);
  expect(body()).toHaveTextContent('review rows');
});

test('the first steps have no bar', () => {
  flow = { ...base, step: 0, typeChoices: [] };
  render(<BookingFlow slug="asha" />);
  expect(bar()).toBeNull();
  expect(body()).toHaveTextContent('types');
});
