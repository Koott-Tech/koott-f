import {
  bookLabel, chipLabel, firstName, followUpLink, followUpSlug, lastSeenLabel, upcomingSlots,
} from '@/lib/followUp';

const tz = 'Asia/Kolkata';
// 11:30 IST, Mon 30 Nov 2026
const now = new Date('2026-11-30T06:00:00.000Z');

describe('lastSeenLabel', () => {
  it('says today, yesterday, or N days ago', () => {
    expect(lastSeenLabel('2026-12-02', '2026-12-02')).toBe('today');
    expect(lastSeenLabel('2026-12-01', '2026-12-02')).toBe('yesterday');
    expect(lastSeenLabel('2026-11-28', '2026-12-02')).toBe('4 days ago');
    expect(lastSeenLabel('2026-02-27', '2026-03-02')).toBe('3 days ago'); // across a month end
  });

  it('gives null for a date ahead or one it cannot read', () => {
    expect(lastSeenLabel('2026-12-03', '2026-12-02')).toBeNull();
    expect(lastSeenLabel('', '2026-12-02')).toBeNull();
    expect(lastSeenLabel('not a date', '2026-12-02')).toBeNull();
  });
});

describe('followUpLink', () => {
  const therapist = { name: 'Irene Cherian' };

  it('deep-links to the plan step with the IST date and time', () => {
    expect(followUpLink(therapist, { date: '2026-11-30', time: '20:00:00' }))
      .toBe('/book/irene-cherian?type=individual&date=2026-11-30&time=20%3A00%3A00');
  });

  it('falls back to the therapist booking page without a slot', () => {
    expect(followUpLink(therapist, null)).toBe('/book/irene-cherian');
    expect(followUpLink(therapist, undefined)).toBe('/book/irene-cherian');
  });

  it('slugs a name with extra spaces or diacritics the way therapistSlug does', () => {
    expect(followUpSlug({ name: '  Irene   Mariam  Cherian ' })).toBe('irene-mariam-cherian');
    expect(followUpSlug({ name: 'Renée Jöseph' })).toBe('ren-e-j-seph');
    expect(followUpLink({ name: '' }, null)).toBeNull();
  });
});

describe('chip and button labels', () => {
  const slot = (iso) => ({ date: '', time: '', startsAt: iso });

  it('words the chip day as Today, Tomorrow, a weekday, or a date past a week', () => {
    expect(chipLabel(slot('2026-11-30T14:30:00.000Z'), tz, now)).toEqual({ day: 'Today', time: '8:00 PM' });
    expect(chipLabel(slot('2026-12-01T13:30:00.000Z'), tz, now)).toEqual({ day: 'Tomorrow', time: '7:00 PM' });
    expect(chipLabel(slot('2026-12-05T05:00:00.000Z'), tz, now)).toEqual({ day: 'Sat', time: '10:30 AM' });
    expect(chipLabel(slot('2026-12-12T05:00:00.000Z'), tz, now).day).toBe('Sat 12 Dec');
  });

  it('reads the IST date and time when startsAt is missing, in the visitor zone', () => {
    expect(chipLabel({ date: '2026-11-30', time: '20:00:00' }, tz, now)).toEqual({ day: 'Today', time: '8:00 PM' });
    // 20:00 IST is 18:30 in Dubai
    expect(chipLabel({ date: '2026-11-30', time: '20:00:00' }, 'Asia/Dubai', now)).toEqual({ day: 'Today', time: '6:30 PM' });
  });

  it('builds the primary label from the picked slot', () => {
    expect(bookLabel(slot('2026-11-30T14:30:00.000Z'), tz, now)).toBe('Book Today, 8:00 PM');
    expect(bookLabel(null, tz, now)).toBe('See available times');
  });

  it('takes the first name for the heading', () => {
    expect(firstName('  Irene Cherian')).toBe('Irene');
    expect(firstName('')).toBe('');
  });

  it('keeps the next three slots still ahead, soonest first', () => {
    const list = [
      slot('2026-12-02T05:00:00.000Z'),
      slot('2026-11-30T05:00:00.000Z'), // already past at 06:00Z
      slot('2026-11-30T14:30:00.000Z'),
      slot('2026-12-01T13:30:00.000Z'),
      slot('2026-12-03T05:00:00.000Z'),
    ];
    expect(upcomingSlots(list, 3, now).map((s) => s.startsAt)).toEqual([
      '2026-11-30T14:30:00.000Z', '2026-12-01T13:30:00.000Z', '2026-12-02T05:00:00.000Z',
    ]);
    expect(upcomingSlots(null, 3, now)).toEqual([]);
  });
});
