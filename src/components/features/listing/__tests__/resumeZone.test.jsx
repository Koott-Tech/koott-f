/** @jest-environment jsdom */
/**
 * The unfinished booking's card shows its time in the zone Booking resumes in: the one
 * chosen there and saved with the draft, else IST. Never the browser's: run with TZ=
 * America/New_York, Pacific/Auckland and UTC too, the answers are the same.
 */
import { act, renderHook } from '@testing-library/react';
import { saveDraft } from '@/lib/bookingDraft';

const mockSlots = jest.fn();
jest.mock('../../../../lib/bookingData', () => ({ loadBookingTherapist: async () => ({ id: 't7' }) }));
jest.mock('../../../../lib/sessionSlots', () => ({ ...jest.requireActual('../../../../lib/sessionSlots'), fetchSlots: (...a) => mockSlots(...a) }));
jest.mock('../../booking/SlotUnavailablePopup', () => function SlotUnavailablePopup() { return null; });

const { resumeLines, useBookingDraft } = require('../ResumeBookingCard');

const at = (ist) => ({ startsAt: new Date(`${ist}+05:30`).toISOString() });
const draft = (ist, zone) => ({ slug: 'devika-raman', therapistId: 't7', therapist: { name: 'Devika Raman' }, kind: 'individual', slot: at(ist), zone });
const shown = (...a) => resumeLines({ draft: draft(...a) }).line.replace(' with Devika', '');

test.each([
  ["a day's end in New York", '2026-12-08T09:00:00', 'Tue, 8 Dec, 9:00 AM'],
  ["a day's end in India, the next day in Auckland", '2026-12-08T19:00:00', 'Tue, 8 Dec, 7:00 PM'],
  ["a month's end in New York", '2026-12-01T09:00:00', 'Tue, 1 Dec, 9:00 AM'],
  ["a month's end in India, the next month in Auckland", '2026-11-30T19:00:00', 'Mon, 30 Nov, 7:00 PM'],
])('%s: the day and time in India, as Booking opens', (_, ist, expected) => {
  expect(shown(ist)).toBe(expected);
  expect(shown(ist, 'IST')).toBe(expected);
});

test('the zone the client chose in Booking stays', () => {
  expect(shown('2026-12-01T09:00:00', 'ET')).toBe('Mon, 30 Nov, 10:30 PM');
});

describe('the card\'s words (Figma 10904:8769, 10904:9583)', () => {
  const D = draft('2026-12-01T09:00:00');
  test('left halfway: "Continue to pay" only once a plan is chosen', () => {
    expect(resumeLines({ draft: D })).toMatchObject({ warn: false, title: 'Finish your booking', line: 'Tue, 1 Dec, 9:00 AM with Devika', action: 'Continue booking', continueHref: '/book/devika-raman?resume=1' });
    expect(resumeLines({ draft: { ...D, planId: 'p', step: 3 } }).action).toBe('Continue to pay');
    expect(resumeLines({ draft: { ...D, planId: 'p', step: 2 } }).action).toBe('Continue booking');
  });
  test('its time gone: other times this week only when there is one', () => {
    const other = at('2026-12-01T11:00:00');
    expect(resumeLines({ draft: D, slotState: 'taken', suggestion: other })).toMatchObject({ warn: true, title: 'Your time was taken', line: 'Devika has other times this week', action: 'Pick a new time' });
    expect(resumeLines({ draft: D, slotState: 'passed' })).toMatchObject({ title: 'Your time has passed', line: 'See when Devika is free' });
  });
  test('a therapist who takes no bookings now: nothing about other times', () => {
    expect(resumeLines({ draft: { ...D, closed: true, planId: 'p', step: 3 }, slotState: 'taken' })).toMatchObject({ warn: false, title: 'Finish your booking', action: 'Continue booking' });
  });
});

describe('the time check looks at the days of that zone', () => {
  beforeEach(() => { jest.useFakeTimers({ now: new Date('2026-12-01T06:30:00+05:30') }); localStorage.clear(); mockSlots.mockReset().mockResolvedValue({}); }); // 30 Nov, 8 PM in New York
  afterEach(() => { jest.useRealTimers(); });
  const asked = async (d) => {
    saveDraft(d);
    renderHook(() => useBookingDraft());
    await act(async () => {});
    return mockSlots.mock.calls.map(([, from, to, , tz]) => [from, to, tz]);
  };
  test('a time to come', async () => {
    expect(await asked(draft('2026-12-03T09:00:00'))).toEqual([['2026-12-03', '2026-12-09', 'Asia/Kolkata']]);
  });
  test('a whole week, also over a change of the clocks in the browser\'s zone', async () => {
    jest.setSystemTime(new Date('2026-10-28T06:30:00+05:30')); // New York's clocks change on 1 November
    expect(await asked(draft('2026-10-28T09:00:00'))).toEqual([['2026-10-28', '2026-11-03', 'Asia/Kolkata']]);
  });
  test('a time that has passed: from today in India', async () => {
    expect(await asked(draft('2026-11-30T09:00:00'))).toEqual([['2026-12-01', '2026-12-07', 'Asia/Kolkata']]);
  });
});
