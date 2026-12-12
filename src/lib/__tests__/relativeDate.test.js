import { relativeDate } from '@/lib/relativeDate';

// Story 3.15: a review's "reviewedOn" as Trust's cards say it, in India's calendar.

const NOW = Date.parse('2026-12-13T04:30:00Z'); // Sun 13 Dec, 10:00 IST

describe('relativeDate', () => {
  test.each([
    ['2026-12-13', 'today'],
    ['2026-12-12', 'yesterday'],
    ['2026-12-10', '3 days ago'],
    ['2026-12-07', '6 days ago'],
    ['2026-12-06', 'a week ago'],
    ['2026-11-21', '3 weeks ago'],
    ['2026-11-13', 'a month ago'],
    ['2026-09-01', '3 months ago'],
    ['2025-12-01', 'a year ago'],
    ['2023-06-01', '3 years ago'],
  ])('%s → %s', (ymd, want) => {
    expect(relativeDate(ymd, NOW)).toBe(want);
  });

  test('the IST day: 23:30 UTC is already the next day in India', () => {
    expect(relativeDate('2026-12-13', Date.parse('2026-12-12T19:00:00Z'))).toBe('today');
    expect(relativeDate('2026-12-12', Date.parse('2026-12-12T18:00:00Z'))).toBe('today');
  });

  test('missing, unreadable or future dates give null', () => {
    expect(relativeDate(null, NOW)).toBe(null);
    expect(relativeDate('', NOW)).toBe(null);
    expect(relativeDate('13/12/2026', NOW)).toBe(null);
    expect(relativeDate('2026-02-30', NOW)).toBe(null);
    expect(relativeDate('2026-12-20', NOW)).toBe(null);
  });
});
