/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import BookingFlow from '../BookingFlow';

// D7a (MO2 gaps 9, 10): presentation only. The step body is keyed by its step and
// carries .km-step (it slides, 31 Dec design; from the left going back); the sticky bar
// (data-k-kb-bar) stays the same element from step to step and slides up once (.km-sheet).

let flow;
jest.mock('../useBookingFlow', () => ({ useBookingFlow: () => flow }));
jest.mock('../../../../lib/useKeyboardInset', () => ({ useKeyboardInset: () => {} }));
jest.mock('../../../../analytics', () => ({ analyticsContext: () => ({}), track: jest.fn(), trackPopup: jest.fn() }));
jest.mock('../../login/AuthModal', () => function AuthModal() { return null; });
jest.mock('../../login/PhoneOtpFlow', () => function PhoneOtpFlow() { return null; });
jest.mock('../../../composites/TimePicker', () => ({ TimePicker: () => <p>time picker</p>, TimePickerSkeleton: () => null }));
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
  step: 1,
  zoneId: 'ist',
  unit: 1500,
  tax: null,
  coupon: null,
  sessionPlace: 'online',
  sessionMode: 'video',
  aboutReady: true,
  about: { name: 'Asha', email: 'asha@example.com' },
  minutes: 50,
  planOffers: [],
  isAuthenticated: () => true,
  back: jest.fn(),
  pay: jest.fn(),
  continueWithSlot: jest.fn(),
  hold: { left: '', over: false, minutes: 0 },
};

const bar = () => document.querySelector('[data-k-kb-bar]');
const body = () => document.querySelector('[data-booking-flow] .km-step');

test('time → Review and back: the body slides, the bar stays the same element, its label crosses over', () => {
  flow = { ...base, step: 1 };
  const { rerender } = render(<BookingFlow slug="asha" />);
  const first = bar();
  expect(first).toHaveClass('km-sheet');
  expect(screen.getByRole('button', { name: 'Continue' })).toBeInTheDocument();
  const timeBody = body();
  expect(timeBody).toHaveTextContent('time picker');

  flow = { ...base, step: 4 };
  rerender(<BookingFlow slug="asha" />);
  expect(bar()).toBe(first);
  expect(first).toHaveAttribute('data-k-kb-bar');
  const pay = screen.getByRole('button', { name: /^Pay / });
  expect(pay.querySelector('.km-swap')).toHaveTextContent(/^Pay /);
  // A new body element (keyed by its step), fading in.
  expect(body()).not.toBe(timeBody);
  expect(body()).toHaveTextContent('review rows');
  const dir = () => document.querySelector('[data-step-dir]').dataset.stepDir;
  expect(dir()).toBe('forward');
  flow = { ...base, step: 1 };
  rerender(<BookingFlow slug="asha" />);
  expect(dir()).toBe('back');
});

test('the first step has no bar', () => {
  flow = { ...base, step: 0, typeChoices: [] };
  render(<BookingFlow slug="asha" />);
  expect(bar()).toBeNull();
  expect(body()).toHaveTextContent('types');
});
