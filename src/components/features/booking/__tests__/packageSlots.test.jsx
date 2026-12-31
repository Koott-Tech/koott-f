/** @jest-environment jsdom */
// Story 5.8: the next session of a package a client already holds (/book/…?package=)
// is picked from the free times of its own length, and Review and the summary beside
// the steps say that length. Everyone here is made up.
import { act, render, renderHook, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockUser = { user: { role: 'client', email: 'client@example.test', profile: { phone_number: '+919999999999' } } };
const mockAuth = { ...mockUser, isAuthenticated: () => true, isLoading: false, login: jest.fn(), logout: jest.fn() };
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));
jest.mock('../../../../contexts/AuthContext', () => ({ useAuth: () => mockAuth }));
jest.mock('../../../../analytics', () => ({ analyticsContext: () => ({}), track: jest.fn(), trackPopup: jest.fn() }));
jest.mock('../../../../lib/api/client', () => ({
  checkoutApi: {}, paymentApi: {}, clientReads: { packages: () => null },
  clientApi: { getClientPackages: jest.fn(), bookRemainingSession: jest.fn() },
}));
jest.mock('../../../../lib/api/useApi', () => ({ useApi: () => ({ data: null }), clearClientReads: jest.fn(() => Promise.resolve()) }));
jest.mock('../../../../lib/api/public', () => ({ publicApi: { tax: { setting: () => Promise.resolve({ data: null }) } } }));
jest.mock('../../../../lib/bookingData', () => ({
  loadBookingTherapist: () => Promise.resolve({ id: 't-1', first_name: 'Leela', last_name: 'Menon', designation: 'Child psychologist' }),
  loadBookingPackages: () => Promise.resolve([]),
}));
const mockSlots = jest.fn(() => Promise.resolve({}));
jest.mock('../../../../lib/sessionSlots', () => ({
  ...jest.requireActual('../../../../lib/sessionSlots'),
  fetchSlots: (...a) => mockSlots(...a),
}));

const { clientApi } = require('../../../../lib/api/client');
const { useBookingFlow } = require('../useBookingFlow');
const { BookingSummary } = require('../BookingSummary');
const { ReviewStep } = require('../steps/ReviewStep');

const held = (package_type, more) => ({
  id: 'cp-1', ...more, psychologist_id: 't-1', total_sessions: 3, remaining_sessions_for_booking: 2,
  package: { id: 'k-1', package_type, session_count: 3, price: 6000 },
});

beforeEach(() => { mockSlots.mockClear(); window.history.replaceState(null, '', '/book/leela?package=cp-1'); });

test.each([
  ['package_3', 'individual', 50], ['couple_package_3', 'couple', 80], ['cs_fu_1_family', 'cs_fu_1_family', 90],
])('a package of %s: the times of %s, %i minutes', async (type, asked, minutes) => {
  clientApi.getClientPackages.mockResolvedValue({ data: { clientPackages: [held(type)] } });
  const { result } = renderHook(() => useBookingFlow('leela'));
  await act(async () => {});
  await act(async () => {});
  expect(result.current.pkgMode).toBeTruthy();
  expect(mockSlots).toHaveBeenCalled();
  mockSlots.mock.calls.forEach((call) => expect(call[3]).toBe(asked));
  expect(result.current.minutes).toBe(minutes);
});

// `session_minutes`: the length koott-b gives its next session (story 5.8), which alone says
// that an older package is a couple's. Without it, by the package's type.
test.each([
  ['package_3', 80, 'couple', 'couple', 80], ['package', 80, 'couple', 'couple', 80], ['grouped', 80, 'couple', 'couple', 80],
  ['package_3', 50, 'individual', 'individual', 50], ['cs_fu_1_family', 90, 'individual', 'cs_fu_1_family', 90],
  ['package_3', undefined, 'individual', 'individual', 50],
])('a package of %s whose next session is %s minutes: %s, the times of %s', async (type, session_minutes, kind, asked, minutes) => {
  clientApi.getClientPackages.mockResolvedValue({ data: { clientPackages: [held(type, { session_minutes })] } });
  const { result } = renderHook(() => useBookingFlow('leela'));
  await act(async () => {});
  await act(async () => {});
  expect(new Set(mockSlots.mock.calls.map((call) => call[3]))).toEqual(new Set([asked]));
  expect([result.current.kind, result.current.minutes]).toEqual([kind, minutes]);
});

test('the summary and Review say the length they are given', () => {
  const slot = { date: '2026-12-21', time: '15:00:00', startsAt: '2026-12-21T09:30:00.000Z' };
  render(<BookingSummary name="Leela Menon" kind="individual" minutes={90} slot={slot} tz="Asia/Kolkata" />);
  expect(screen.getByText('Individual Therapy · 90 min')).toBeInTheDocument();
  render(
    <ReviewStep
      name="Leela Menon" initials="LM" kind="individual" minutes={90} plan={{}} pkgMode={{}} pack={{ number: 2, total: 3, left: 1 }} slot={slot}
      tz="Asia/Kolkata" zone={{ short: 'IST' }} bill={{ sessions: 1, total: 0, planTotal: 0 }} onEdit={() => {}}
    />,
  );
  expect(screen.getByRole('button', { name: /^When: Mon, 21 Dec, 3:00 PM, IST, 90 minutes/ })).toBeInTheDocument();
});
