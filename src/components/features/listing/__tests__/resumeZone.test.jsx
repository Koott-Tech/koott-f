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
// Comma and am/PM differ between versions of the language data; the day and the time do not.
const plain = (s) => s.replace(/^(\w{3}),/, '$1').replace(/\s/g, ' ').replace(/[ap]m$/i, (m) => m.toUpperCase());
const shown = (...a) => { const r = resumeLines({ draft: draft(...a) }); return `${plain(r.dateText)}, ${plain(r.timeText)}`; };

test.each([
  ["a day's end in New York", '2026-12-08T09:00:00', 'Tue 8 Dec, 9:00 AM'],
  ["a day's end in India, the next day in Auckland", '2026-12-08T19:00:00', 'Tue 8 Dec, 7:00 PM'],
  ["a month's end in New York", '2026-12-01T09:00:00', 'Tue 1 Dec, 9:00 AM'],
  ["a month's end in India, the next month in Auckland", '2026-11-30T19:00:00', 'Mon 30 Nov, 7:00 PM'],
])('%s: the day and time in India, as Booking opens', (_, ist, expected) => {
  expect(shown(ist)).toBe(expected);
  expect(shown(ist, 'IST')).toBe(expected);
});

test('the zone the client chose in Booking stays', () => {
  expect(shown('2026-12-01T09:00:00', 'ET')).toBe('Mon 30 Nov, 10:30 PM');
});

test('the time that is gone and the one offered instead are in the same zone', () => {
  const r = resumeLines({ draft: draft('2026-12-01T09:00:00'), slotState: 'taken', suggestion: at('2026-12-01T11:00:00') });
  expect(['lostLabel', 'suggestDate', 'suggestTime', 'dateText', 'timeText'].map((k) => plain(r[k])))
    .toEqual(['Tue 1 Dec, 9:00 AM', 'Tue 1 Dec', '11:00 AM', 'Tue 1 Dec', '11:00 AM']);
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
