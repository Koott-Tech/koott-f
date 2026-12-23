/** @jest-environment jsdom */
import {
  FOLLOW_UP_DISMISS_KEY, bookLabel, chipLabel, dismissFollowUp, firstName, followUpLink, followUpSlug,
  followUpToShow, isFollowUpDismissed, lastSeenLabel, shouldAskFollowUp, upcomingSlots,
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

  it('with a package id: that package\'s booking, with the time held (story 2.4)', () => {
    expect(followUpLink(therapist, { date: '2026-11-30', time: '20:00:00' }, 'cp-1'))
      .toBe('/book/irene-cherian?package=cp-1&date=2026-11-30&time=20%3A00%3A00');
    expect(followUpLink(therapist, null, 'cp-1')).toBe('/book/irene-cherian?package=cp-1');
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

describe('whether to show the sheet', () => {
  const data = {
    suggest: true,
    therapist: { id: 't1', name: 'Irene Cherian' },
    last_session: { id: 's1', date: '2026-11-26' },
    slots: [],
  };

  it('shows the data when there is something to suggest, bare or in the { data } envelope', () => {
    expect(followUpToShow(data)).toBe(data);
    expect(followUpToShow({ success: true, data })).toBe(data);
  });

  it('shows nothing for suggest:false (booked / no history)', () => {
    expect(followUpToShow({ success: true, data: { suggest: false, reason: 'booked' } })).toBeNull();
    expect(followUpToShow({ suggest: false, reason: 'no_history' })).toBeNull();
  });

  it('shows nothing without a therapist name', () => {
    expect(followUpToShow({ ...data, therapist: null })).toBeNull();
    expect(followUpToShow({ ...data, therapist: { id: 't1', name: '' } })).toBeNull();
  });

  it('shows nothing for a failed request', () => {
    expect(followUpToShow(null)).toBeNull();
    expect(followUpToShow(undefined)).toBeNull();
  });

  it('asks only a signed-in client who has not dismissed it', () => {
    expect(shouldAskFollowUp({ isClient: true, dismissed: false })).toBe(true);
    expect(shouldAskFollowUp({ isClient: false, dismissed: false })).toBe(false);
    expect(shouldAskFollowUp({ isClient: true, dismissed: true })).toBe(false);
  });
});

describe('session dismissal', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    window.sessionStorage.clear();
  });

  it('round-trips through sessionStorage', () => {
    expect(isFollowUpDismissed()).toBe(false);
    dismissFollowUp();
    expect(window.sessionStorage.getItem(FOLLOW_UP_DISMISS_KEY)).toBe('1');
    expect(isFollowUpDismissed()).toBe(true);
  });

  it('reads as not dismissed, and does not throw, when storage is blocked', () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(() => dismissFollowUp()).not.toThrow();
    expect(isFollowUpDismissed()).toBe(false);
  });
});

describe('a therapist who is not bookable (story 2.4)', () => {
  const answer = (over) => ({ success: true, data: { suggest: true, therapist: { name: 'Irene Cherian', bookable: false }, slots: [], ...over } });

  it('is suggested with sessions already paid for, and never without', () => {
    expect(followUpToShow(answer({ package_id: 'cp-1' }))).toMatchObject({ package_id: 'cp-1' });
    expect(followUpToShow(answer({ package_id: null }))).toBeNull();
    expect(followUpToShow({ success: true, data: { suggest: false, reason: 'not_bookable' } })).toBeNull();
  });
});
