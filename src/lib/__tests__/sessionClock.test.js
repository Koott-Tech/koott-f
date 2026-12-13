import { sessionClock, sessionDay } from '../sessionClock';

// The session: Wed 9 Dec 2026, 6:00 PM in India (12:30 UTC).
const AT = new Date('2026-12-09T18:00:00+05:30');

afterEach(() => jest.useRealTimers());

describe('sessionClock: IST first, the client zone second only when it differs', () => {
  it('shows only the IST clock for a client in India', () => {
    jest.useFakeTimers({ now: new Date('2026-12-08T04:30:00Z') });
    expect(sessionClock(AT, 'Asia/Kolkata')).toEqual({ ist: 'Tomorrow, 6:00 PM', zone: 'IST', other: null });
    expect(sessionClock(AT, 'Asia/Colombo').other).toBeNull(); // another +5:30 zone
    expect(sessionClock(AT).other).toBeNull(); // no zone: India
  });

  it('adds the client zone after IST for a client abroad', () => {
    jest.useFakeTimers({ now: new Date('2026-12-08T04:30:00Z') });
    expect(sessionClock(AT, 'Europe/London')).toEqual({ ist: 'Tomorrow, 6:00 PM', zone: 'IST', other: { time: '12:30 PM', zone: 'GMT' } });
    expect(sessionClock(AT, 'America/Los_Angeles').other).toEqual({ time: '4:30 AM', zone: 'PST' });
    expect(sessionClock(AT, 'Asia/Dubai').other).toEqual({ time: '4:30 PM', zone: 'GMT +4' });
  });

  it('counts Today and Tomorrow in India, whatever the machine zone, near India midnight', () => {
    // 00:10 on Wed 9 Dec in India is still Tue 8 Dec in UTC and Los Angeles.
    jest.useFakeTimers({ now: new Date('2026-12-08T18:40:00Z') });
    expect(sessionClock(AT, 'Europe/London').ist).toBe('Today, 6:00 PM');
    // 23:50 on Tue 8 Dec in India: the session is tomorrow.
    jest.setSystemTime(new Date('2026-12-08T18:20:00Z'));
    expect(sessionClock(AT, 'America/Los_Angeles').ist).toBe('Tomorrow, 6:00 PM');
  });

  it('writes a later day out, and nothing without a start', () => {
    jest.useFakeTimers({ now: new Date('2026-12-01T04:30:00Z') });
    expect(sessionClock(AT, 'Asia/Kolkata').ist).toBe('Wed 09 Dec, 6:00 PM');
    expect(sessionClock(null, 'Asia/Kolkata')).toBeNull();
  });
});

describe('sessionDay', () => {
  it('is the India day and time, as the compact card says it', () => {
    expect(sessionDay(new Date('2026-12-09T18:30:00Z'))).toBe('Thu 10 Dec · 12:00 AM');
    expect(sessionDay(null)).toBe('');
  });
});
