/**
 * Booking's time-zone list and the IST values every order books with (story 3.3,
 * requirement 8; B5). The clock is pinned; the suite passes under TZ=UTC and
 * TZ=America/Los_Angeles alike, because every zone is named explicitly.
 */
import { BOOKING_ZONES, DEFAULT_ZONE_ID, istBookingValues, zoneById, zoneOffset } from '@/lib/bookingZones';
import { IST, dayKey, fetchSlots, timeLabel } from '@/lib/sessionSlots';
import { slotsApi } from '../api/client';

jest.mock('../api/client', () => ({ slotsApi: { answer: jest.fn() } }));

const NOW = new Date('2026-12-08T10:00:00+05:30');
beforeAll(() => { jest.useFakeTimers({ now: NOW }); });
afterAll(() => { jest.useRealTimers(); });

/** koott-b's answer for two IST days: early, mid-day and late starts. */
const ANSWER = {
  success: true,
  data: {
    days: [
      { date: '2026-12-09', slots: [{ time: '00:30:00' }, { time: '09:00:00' }, { time: '15:00:00' }, { time: '23:30:00' }] },
      { date: '2026-12-10', slots: [{ time: '06:00:00' }, { time: '19:30:00' }] },
    ],
  },
};

describe('the zone list', () => {
  test('IST first, and the default', () => {
    expect(BOOKING_ZONES[0]).toMatchObject({ id: 'IST', tz: 'Asia/Kolkata', short: 'IST' });
    expect(DEFAULT_ZONE_ID).toBe('IST');
    expect(zoneById(DEFAULT_ZONE_ID).tz).toBe(IST);
  });

  test('the dev list (1.4 countries, one entry per USA/Canada region; Q12)', () => {
    expect(BOOKING_ZONES.map((z) => z.tz)).toEqual([
      'Asia/Kolkata', 'Asia/Dubai', 'Asia/Riyadh', 'Asia/Qatar', 'Asia/Kuwait', 'Asia/Muscat', 'Asia/Bahrain',
      'Europe/London', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles',
    ]);
  });

  test('ids are unique and an unknown id falls back to IST', () => {
    expect(new Set(BOOKING_ZONES.map((z) => z.id)).size).toBe(BOOKING_ZONES.length);
    expect(zoneById('nope').id).toBe('IST');
    expect(zoneById(undefined).id).toBe('IST');
  });

  test('every zone is a zone this runtime knows', () => {
    for (const z of BOOKING_ZONES) {
      expect(() => new Intl.DateTimeFormat('en-GB', { timeZone: z.tz })).not.toThrow();
      expect(zoneOffset(z.tz, NOW)).toMatch(/^GMT/);
    }
    expect(zoneOffset(IST, NOW)).toBe('GMT+5:30');
    expect(zoneOffset('America/Los_Angeles', NOW)).toBe('GMT-8');
  });
});

describe('slots are booked in IST whatever zone shows them', () => {
  beforeEach(() => {
    slotsApi.answer.mockResolvedValue({ ok: true, json: async () => ANSWER });
  });

  test.each(BOOKING_ZONES.map((z) => [z.id, z.tz]))('%s', async (_id, tz) => {
    // The visible range is wide enough that every start lands inside it in every zone.
    const map = await fetchSlots('t1', '2026-12-08', '2026-12-11', 'individual', tz);
    const shown = Object.values(map).flat();
    expect(shown).toHaveLength(6);
    for (const slot of shown) {
      const { scheduledDate, scheduledTime } = istBookingValues(slot);
      // The order carries the IST values koott-b sent …
      expect(dayKey(slot.startsAt, IST)).toBe(scheduledDate);
      expect(ANSWER.data.days.find((d) => d.date === scheduledDate).slots.map((s) => s.time)).toContain(scheduledTime);
      // … while the label is the zone's own time.
      expect(slot.label).toBe(timeLabel(slot.startsAt, tz));
    }
  });

  test('the same IST start shows on different days in Kolkata and Los Angeles', async () => {
    const ist = await fetchSlots('t1', '2026-12-08', '2026-12-11', 'individual', IST);
    const la = await fetchSlots('t1', '2026-12-08', '2026-12-11', 'individual', 'America/Los_Angeles');
    const early = (m) => Object.entries(m).flatMap(([k, list]) => list.map((s) => [k, s]))
      .find(([, s]) => s.date === '2026-12-09' && s.time === '00:30:00');
    expect(early(ist)[0]).toBe('2026-12-09');
    expect(early(la)[0]).toBe('2026-12-08');
    expect(istBookingValues(early(la)[1])).toEqual({ scheduledDate: '2026-12-09', scheduledTime: '00:30:00' });
  });
});
