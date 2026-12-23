/** @jest-environment jsdom */
// Story 2.4: the kept booking of a therapist who has left the public list, or takes no
// bookings now. No price; a signed-out visitor isn't sent to a 404. Everyone is made up.
import { act, renderHook } from '@testing-library/react';
import { saveDraft } from '@/lib/bookingDraft';

const mockLoad = jest.fn();
jest.mock('../../../../lib/bookingData', () => ({ loadBookingTherapist: (...a) => mockLoad(...a) }));
let mockSession = false;
jest.mock('../../../../lib/api/session', () => ({ ...jest.requireActual('../../../../lib/api/session'), hasSession: () => mockSession }));
jest.mock('../../../../lib/sessionSlots', () => ({ ...jest.requireActual('../../../../lib/sessionSlots'), fetchSlots: () => Promise.reject(new Error('down')) }));
jest.mock('../../booking/SlotUnavailablePopup', () => function SlotUnavailablePopup() { return null; });

const { useBookingDraft } = require('../ResumeBookingCard');

beforeEach(() => {
  localStorage.clear();
  const at = new Date(Date.now() + 86400e3).toISOString();
  saveDraft({ slug: 'devika-raman', therapistId: 't7', therapist: { name: 'Devika Raman' }, kind: 'individual', slot: { date: at.slice(0, 10), time: '15:00:00', startsAt: at }, planId: 'p', price: 1400, step: 3 });
});
const draftNow = async () => {
  const { result } = renderHook(() => useBookingDraft());
  await act(async () => {});
  return result.current.draft;
};

test.each([
  ['listed and bookable', { id: 't7' }, false, 'open'],
  ['listed, taking no bookings', { id: 't7', bookable: false }, false, 'closed'],
  ['not listed, signed in', null, true, 'closed'],
  ['not listed, signed out', null, false, 'none'],
])('%s: %s', async (_, therapist, signedIn, expected) => {
  mockSession = signedIn;
  mockLoad.mockResolvedValue(therapist);
  const draft = await draftNow();
  expect(draft ? (draft.closed ? 'closed' : 'open') : 'none').toBe(expected);
});

test('the list cannot be read: the card stays as it was', async () => {
  mockLoad.mockRejectedValue(new Error('down'));
  expect(await draftNow()).toMatchObject({ slug: 'devika-raman', price: 1400 });
});
