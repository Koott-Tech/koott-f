/** @jest-environment jsdom */
/**
 * Story 8.2, requirement 7: a session booked from a plan bought on Pricing, in 4.2's
 * flow. Nothing to pay: POST /clients/book-remaining-session with the plan's id and
 * the therapist (which binds an unbound plan); koott-b's refusal message is shown.
 * From ?package=<plan id>, a plan that has ended, is used up or is not for this
 * therapist says so before any booking (koott-b's words); a therapist package is
 * booked exactly as before (no psychologist_id).
 */
import { act, renderHook, waitFor } from '@testing-library/react';
import { ApiError } from '@/lib/api/errors';

jest.mock('../../../../analytics', () => ({ analyticsContext: () => ({}), track: jest.fn() }));
jest.mock('../../../../lib/api/client', () => ({
  checkoutApi: { checkCoupon: jest.fn(), reportFailure: jest.fn() },
  clientApi: { getClientPackages: jest.fn(), bookRemainingSession: jest.fn() },
  paymentApi: { createPaymentOrder: jest.fn() },
}));
jest.mock('../../../../lib/api/useApi', () => ({ clearClientReads: jest.fn(() => Promise.resolve()) }));
jest.mock('../payment', () => ({ loadRazorpay: jest.fn(() => Promise.resolve()), confirmPayment: jest.fn() }));

const { clientApi, paymentApi } = require('../../../../lib/api/client');
const { clearClientReads } = require('../../../../lib/api/useApi');
const { usePayment, PLAN_TEXT } = require('../usePayment');

const SLOT = { startsAt: '2026-12-21T09:30:00.000Z', date: '2026-12-21', time: '15:00' }; // 15:00 IST
const MEERA = { id: 't-1', first_name: 'Meera', last_name: 'Nair', specialist_category: 'clinical-psychologist' };
const PLAN_ROW = {
  id: 'cp1', plan_id: 'plan-1', plan_name: 'Care Pack', total_sessions: 3, remaining_sessions_for_booking: 3,
  expires_at: '2099-02-16T06:00:00.000Z', plan_therapist_types: [], psychologist_id: null, psychologist: null, package: null,
};

function setup(over = {}) {
  const props = {
    therapist: MEERA, name: 'Meera Nair', unitPrice: 1500, slot: SLOT, plan: null, kind: null,
    about: {}, verified: null, accountPhone: '+919999999999', sessionMode: null, sessionPlace: null, who: 'me', someone: {},
    packageParam: null, authLoading: false, signedIn: true, isAuthenticated: () => true, user: { role: 'client' },
    setKind: jest.fn(), setPlan: jest.fn(), setStep: jest.fn(), setAuthFor: jest.fn(), setAuthOpen: jest.fn(),
    forgetVerified: jest.fn(), step: 2, onSlotTaken: jest.fn(),
    ...over,
  };
  const hook = renderHook((p) => usePayment(p), { initialProps: props });
  return { ...hook, props };
}

beforeEach(() => { jest.clearAllMocks(); });

test('chosen on the plan step: an individual session, nothing to pay; the booking names the therapist', async () => {
  clientApi.bookRemainingSession.mockResolvedValue({ success: true, data: { session: { id: 's1' } } });
  const { result, props } = setup();
  act(() => { result.current.startPlanMode(PLAN_ROW, true); });
  expect(props.setKind).toHaveBeenCalledWith('individual');
  expect(props.setPlan).toHaveBeenCalledWith(expect.objectContaining({ id: 'cp1', price: 0, fromPlan: true }));
  expect(props.setStep).toHaveBeenCalledWith(4);
  expect(result.current.pkgSessionNo).toBe(1);
  expect(result.current.pkgTotal).toBe(3);
  await act(async () => { await result.current.confirmPackageSession(); });
  expect(clientApi.bookRemainingSession).toHaveBeenCalledWith({
    package_id: 'cp1', psychologist_id: 't-1', scheduled_date: '2026-12-21', scheduled_time: '15:00',
  });
  expect(paymentApi.createPaymentOrder).not.toHaveBeenCalled();
  expect(result.current.booked).toEqual({ startsAt: SLOT.startsAt, left: 2, sessionId: 's1', number: 1, total: 3 });
  expect(clearClientReads).toHaveBeenCalled();
});

test.each([
  ['PLAN_EXPIRED', 400, 'This time is after your plan ends. Please pick an earlier time.'],
  ['PLAN_USED_UP', 409, 'All sessions in this plan are used.'],
  ['PLAN_NOT_FOR_THERAPIST', 403, "This plan can't be used with this therapist."],
  ['NOT_YOUR_PLAN', 403, "This plan isn't on your account."],
])('%s: koott-b\'s message, nothing booked', async (code, status, message) => {
  clientApi.bookRemainingSession.mockRejectedValue(new ApiError(message, { status, code }));
  const { result, props } = setup();
  act(() => { result.current.startPlanMode(PLAN_ROW, true); });
  await act(async () => { await result.current.confirmPackageSession(); });
  expect(result.current.payErr).toBe(message);
  expect(result.current.booked).toBeNull();
  expect(props.onSlotTaken).not.toHaveBeenCalled();
});

test('back from a plan chosen on the step: the plans again, nothing kept', () => {
  const { result, props } = setup();
  act(() => { result.current.startPlanMode(PLAN_ROW, false); });
  expect(props.setStep).toHaveBeenLastCalledWith(1);
  act(() => { result.current.leavePlanMode(); });
  expect(result.current.pkgMode).toBeNull();
  expect(props.setPlan).toHaveBeenLastCalledWith(null);
  expect(props.setStep).toHaveBeenLastCalledWith(2);
});

test.each([
  ['ended', { expires_at: '2020-01-01T00:00:00.000Z' }, PLAN_TEXT.expired],
  ['used up', { remaining_sessions_for_booking: 0 }, PLAN_TEXT.used],
  ['bound to another therapist', { psychologist_id: 't-9' }, PLAN_TEXT.notForTherapist],
  ['for another type', { plan_therapist_types: ['couples-therapist'] }, PLAN_TEXT.notForTherapist],
])('?package=<plan> %s: said before any booking', async (_, over, message) => {
  clientApi.getClientPackages.mockResolvedValue({ data: { clientPackages: [{ ...PLAN_ROW, ...over }] } });
  const { result } = setup({ packageParam: 'cp1' });
  await waitFor(() => expect(result.current.pkgErr).toBe(message));
  expect(result.current.pkgMode).toBeNull();
});

test('?package=<plan> it covers: on to the time, booked with the therapist', async () => {
  clientApi.getClientPackages.mockResolvedValue({ data: { clientPackages: [{ ...PLAN_ROW, psychologist_id: 't-1', psychologist: MEERA }] } });
  const { result, props } = setup({ packageParam: 'cp1' });
  await waitFor(() => expect(result.current.pkgMode).not.toBeNull());
  expect(props.setStep).toHaveBeenCalledWith(1);
  expect(props.setPlan).toHaveBeenCalledWith(expect.objectContaining({ fromPlan: true }));
});

test('a therapist package books exactly as before: no psychologist_id', async () => {
  const pkg = { id: 'k1', psychologist_id: 't-1', psychologist: MEERA, remaining_sessions_for_booking: 2, total_sessions: 3, package: { package_type: 'individual', session_count: 3 } };
  clientApi.getClientPackages.mockResolvedValue({ data: { clientPackages: [pkg] } });
  clientApi.bookRemainingSession.mockResolvedValue({ success: true, data: {} });
  const { result } = setup({ packageParam: 'k1' });
  await waitFor(() => expect(result.current.pkgMode).not.toBeNull());
  await act(async () => { await result.current.confirmPackageSession(); });
  expect(clientApi.bookRemainingSession).toHaveBeenCalledWith({ package_id: 'k1', scheduled_date: '2026-12-21', scheduled_time: '15:00' });
  expect(clearClientReads).not.toHaveBeenCalled();
});

test.each([
  ['the number koott-b gives: session 2 was cancelled, and its place is free again', { next_session_number: 2 }, 2],
  ['none from koott-b (older sessions beside it): counted from what is left, as before', { next_session_number: null }, 4],
  ['an older koott-b: the same', {}, 4],
])('the session number of a package: %s', async (_, more, number) => {
  const pkg = { id: 'k1', psychologist_id: 't-1', psychologist: MEERA, remaining_sessions_for_booking: 1, total_sessions: 4, package: { package_type: 'individual', session_count: 4 }, ...more };
  clientApi.getClientPackages.mockResolvedValue({ data: { clientPackages: [pkg] } });
  const { result } = setup({ packageParam: 'k1' });
  await waitFor(() => expect(result.current.pkgMode).not.toBeNull());
  expect([result.current.pkgSessionNo, result.current.pkgTotal]).toEqual([number, 4]);
});
