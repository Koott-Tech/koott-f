import { earliestSlots, isPopularPlan, periodOf } from '@/lib/sessionSlots';

describe('isPopularPlan', () => {
  it('marks the 6-session tier of any session type', () => {
    expect(isPopularPlan({ package_type: 'package_6', session_count: 6 })).toBe(true);
    expect(isPopularPlan({ package_type: 'couple_package_6', session_count: 6 })).toBe(true);
    expect(isPopularPlan({ package_type: 'psychiatry_15_package_6', session_count: '6' })).toBe(true);
  });

  it('leaves other tiers, singles and missing plans unmarked', () => {
    expect(isPopularPlan({ package_type: 'package_3', session_count: 3 })).toBe(false);
    expect(isPopularPlan({ package_type: 'package_9', session_count: 9 })).toBe(false);
    expect(isPopularPlan({ package_type: 'individual', session_count: 1 })).toBe(false);
    expect(isPopularPlan(null)).toBe(false);
  });
});

const s = (startsAt) => ({ date: startsAt.slice(0, 10), time: '00:00:00', startsAt, label: startsAt });

describe('earliestSlots', () => {
  const now = '2026-11-30T10:00:00.000Z';

  it('drops starts that have passed and keeps the soonest first', () => {
    const map = {
      '2026-11-30': [s('2026-11-30T09:00:00.000Z'), s('2026-11-30T10:00:00.000Z'), s('2026-11-30T12:00:00.000Z')],
    };
    expect(earliestSlots(map, 4, now).map((x) => x.startsAt)).toEqual(['2026-11-30T12:00:00.000Z']);
  });

  it('crosses days and month end, sorted across the whole map', () => {
    const map = {
      '2026-12-02': [s('2026-12-02T04:00:00.000Z')],
      '2026-11-30': [s('2026-11-30T15:00:00.000Z')],
      '2026-12-01': [s('2026-12-01T05:00:00.000Z'), s('2026-12-01T03:00:00.000Z')],
    };
    expect(earliestSlots(map, 3, now).map((x) => x.startsAt)).toEqual([
      '2026-11-30T15:00:00.000Z', '2026-12-01T03:00:00.000Z', '2026-12-01T05:00:00.000Z',
    ]);
  });

  it('returns fewer than n when that is all there is', () => {
    const map = { '2026-12-01': [s('2026-12-01T03:00:00.000Z'), s('2026-12-01T04:00:00.000Z')] };
    expect(earliestSlots(map, 4, now)).toHaveLength(2);
  });

  it('returns an empty list for an empty or missing map', () => {
    expect(earliestSlots({}, 4, now)).toEqual([]);
    expect(earliestSlots(undefined, 4, now)).toEqual([]);
  });
});

describe('periodOf', () => {
  // America/New_York is UTC-5 in December.
  const tz = 'America/New_York';
  it.each([
    ['2026-12-02T16:59:00.000Z', 'morning'],   // 11:59
    ['2026-12-02T17:00:00.000Z', 'afternoon'], // 12:00
    ['2026-12-02T21:59:00.000Z', 'afternoon'], // 16:59
    ['2026-12-02T22:00:00.000Z', 'evening'],   // 17:00
    ['2026-12-02T05:00:00.000Z', 'morning'],   // 00:00
  ])('%s in New York is %s', (iso, expected) => {
    expect(periodOf(iso, tz)).toBe(expected);
  });

  it('reads the hour in the zone given, not UTC', () => {
    // 06:30 UTC is 12:00 in IST
    expect(periodOf('2026-12-02T06:30:00.000Z', 'Asia/Kolkata')).toBe('afternoon');
    expect(periodOf('2026-12-02T06:30:00.000Z', tz)).toBe('morning');
  });
});
