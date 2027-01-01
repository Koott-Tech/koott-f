import { cardWhenLabel, nextIstDays, whenLabel } from '../nextAvailable';

// Times and days in Asia/Kolkata whatever the machine's zone (run under TZ=UTC
// and TZ=America/Los_Angeles); `now` is passed, so no fake clock is needed.
const at = (iso) => new Date(iso).getTime();

describe('whenLabel', () => {
  const now = at('2026-12-08T04:30:00Z'); // Tue 8 Dec, 10:00 IST
  test('today, tomorrow, then the date, all in IST', () => {
    expect(whenLabel('2026-12-08T07:00:00Z', undefined, now)).toBe('Today, 12:30 PM');
    expect(whenLabel('2026-12-09T06:30:00Z', undefined, now)).toBe('Tomorrow, 12:00 PM');
    expect(whenLabel('2026-12-10T03:30:00Z', undefined, now)).toBe('Thu 10 Dec, 9:00 AM');
  });

  test('around IST midnight the day flips at India\'s midnight', () => {
    const late = at('2026-12-08T18:20:00Z'); // 23:50 IST, Tue 8
    expect(whenLabel('2026-12-08T18:29:00Z', undefined, late)).toBe('Today, 11:59 PM');
    expect(whenLabel('2026-12-08T18:30:00Z', undefined, late)).toBe('Tomorrow, 12:00 AM');
    const after = at('2026-12-08T18:40:00Z'); // 00:10 IST, Wed 9 (still the 8th in UTC and LA)
    expect(whenLabel('2026-12-08T19:00:00Z', undefined, after)).toBe('Today, 12:30 AM');
    expect(whenLabel('2026-12-08T18:20:00Z', undefined, after)).toBe('Tue 8 Dec, 11:50 PM');
  });

  test('another zone when asked; nothing for no time or a bad one', () => {
    expect(whenLabel('2026-12-08T07:00:00Z', 'UTC', now)).toBe('Today, 7:00 AM');
    expect(whenLabel(null)).toBe('');
    expect(whenLabel('not a date')).toBe('');
  });
});

describe('nextIstDays', () => {
  test('the four days after today in IST', () => {
    expect(nextIstDays(4, at('2026-12-08T04:30:00Z'))).toEqual([
      { key: '2026-12-09', day: 'Wed', date: 9 },
      { key: '2026-12-10', day: 'Thu', date: 10 },
      { key: '2026-12-11', day: 'Fri', date: 11 },
      { key: '2026-12-12', day: 'Sat', date: 12 },
    ]);
  });

  test('just after IST midnight, today is already the next day', () => {
    expect(nextIstDays(1, at('2026-12-08T18:40:00Z'))).toEqual([{ key: '2026-12-10', day: 'Thu', date: 10 }]);
    expect(nextIstDays(1, at('2026-12-31T18:40:00Z'))).toEqual([{ key: '2027-01-02', day: 'Sat', date: 2 }]);
  });
});

describe('cardWhenLabel (D11.5)', () => {
  // Late morning so "now" is the same IST day in every zone the suite runs under.
  const now = at('2026-12-08T04:30:00Z'); // Tue 8 Dec, 10:00 IST
  test('today: "Today" and the time, the hour alone on the hour', () => {
    expect(cardWhenLabel('2026-12-08T06:30:00Z', undefined, now)).toBe('Today, 12 PM');
    expect(cardWhenLabel('2026-12-08T07:00:00Z', undefined, now)).toBe('Today, 12:30 PM');
  });
  test('the next six days: three capital letters and the time, never "Tomorrow"', () => {
    expect(cardWhenLabel('2026-12-09T10:30:00Z', undefined, now)).toBe('WED, 4 PM');
    expect(cardWhenLabel('2026-12-14T03:45:00Z', undefined, now)).toBe('MON, 9:15 AM');
    expect(cardWhenLabel('2026-12-09T06:30:00Z', undefined, now)).not.toMatch(/Tomorrow/);
  });
  test('a week or more ahead: the date and a three-letter month, no time', () => {
    expect(cardWhenLabel('2026-12-15T06:30:00Z', undefined, now)).toBe('15 DEC');
    expect(cardWhenLabel('2027-02-12T06:30:00Z', undefined, now)).toBe('12 FEB');
    expect(cardWhenLabel('2026-09-08T06:30:00Z', undefined, now)).toBe('8 SEP'); // never "Sept"
  });
  test('the day turns at India\'s midnight', () => {
    const late = at('2026-12-08T18:20:00Z'); // 23:50 IST, Tue 8
    expect(cardWhenLabel('2026-12-08T18:29:00Z', undefined, late)).toBe('Today, 11:59 PM');
    expect(cardWhenLabel('2026-12-08T18:30:00Z', undefined, late)).toBe('WED, 12 AM');
  });
  test('nothing for no time or a bad one', () => {
    expect(cardWhenLabel(null)).toBe('');
    expect(cardWhenLabel('nope')).toBe('');
  });
});
