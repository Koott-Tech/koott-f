/**
 * Story 6.3: an event's state (requirement 7), its display fields with no join
 * link (security), and the calendar file (requirement 8). Dates show in IST
 * whatever the zone the tests run in (run under TZ=UTC and America/Los_Angeles).
 */
import { eventState, msUntilNextState, isUpcoming, DEFAULT_LENGTH_MS } from '../events/state';
import { toEventView, toEventViews, dateFromText, splitItem, timeLabel, dateParts } from '../events/view';
import { buildIcs, icsFileName, icsStamp, icsText } from '../events/ics';

const AT = (iso) => Date.parse(iso);
const EV = { startsAt: '2025-04-12T13:30:00.000Z', endsAt: '2025-04-12T14:30:00.000Z' }; // 7–8 pm IST

describe('eventState', () => {
  test('upcoming before the start, live from the start, ended at the end', () => {
    expect(eventState(EV, AT('2025-04-12T13:29:59Z'))).toBe('upcoming');
    expect(eventState(EV, AT('2025-04-12T13:30:00Z'))).toBe('live');
    expect(eventState(EV, AT('2025-04-12T14:29:59Z'))).toBe('live');
    expect(eventState(EV, AT('2025-04-12T14:30:00Z'))).toBe('ended');
  });

  test('cancelled wins at any time', () => {
    for (const t of ['2025-04-01T00:00:00Z', '2025-04-12T13:45:00Z', '2026-01-01T00:00:00Z']) {
      expect(eventState({ ...EV, cancelled: true }, AT(t))).toBe('cancelled');
    }
  });

  test('a start with no end (or an end before it) is live for an hour', () => {
    const e = { startsAt: EV.startsAt, endsAt: null };
    expect(eventState(e, AT(EV.startsAt) + DEFAULT_LENGTH_MS - 1)).toBe('live');
    expect(eventState(e, AT(EV.startsAt) + DEFAULT_LENGTH_MS)).toBe('ended');
    expect(eventState({ startsAt: EV.startsAt, endsAt: '2025-04-12T10:00:00Z' }, AT('2025-04-12T14:00:00Z'))).toBe('live');
  });

  test('no times: the date text decides, ended after that day in IST, never live', () => {
    const e = { whenText: '12 April 2025, 7:00 – 8:00 pm' };
    expect(eventState(e, AT('2025-04-12T18:29:00Z'))).toBe('upcoming'); // 23:59 IST
    expect(eventState(e, AT('2025-04-12T18:30:00Z'))).toBe('ended');
    expect(eventState({ whenText: 'Sat, 12 Apr' }, AT('2030-01-01T00:00:00Z'))).toBe('upcoming');
    expect(eventState({}, Date.now())).toBe('upcoming');
  });

  test('accepts a Date for now', () => {
    expect(eventState(EV, new Date('2025-04-12T13:45:00Z'))).toBe('live');
  });

  test('the next change: the start, then the end, then none', () => {
    expect(msUntilNextState(EV, AT('2025-04-12T13:29:00Z'))).toBe(60_000);
    expect(msUntilNextState(EV, AT('2025-04-12T14:29:00Z'))).toBe(60_000);
    expect(msUntilNextState(EV, AT('2025-04-12T15:00:00Z'))).toBeNull();
    expect(msUntilNextState({ ...EV, cancelled: true }, AT('2025-04-12T13:00:00Z'))).toBeNull();
    expect(msUntilNextState({ whenText: '12 April 2025' }, 0)).toBeNull();
  });

  test('Upcoming on /events holds upcoming and live events', () => {
    expect(isUpcoming(EV, AT('2025-04-12T13:45:00Z'))).toBe(true);
    expect(isUpcoming(EV, AT('2025-04-12T15:00:00Z'))).toBe(false);
    expect(isUpcoming({ ...EV, cancelled: true }, AT('2025-04-01T00:00:00Z'))).toBe(false);
  });
});

describe('dates in IST', () => {
  test('parts and times', () => {
    expect(dateParts(AT('2025-04-12T13:30:00Z'))).toEqual({
      date: '12 Apr 2025', dayMonth: 'Sat, 12 Apr', weekday: 'Saturday', month: 'APR', day: '12', isoDay: '2025-04-12',
    });
    // 20:00 UTC on the 6th is the 7th in IST; September is "Sep".
    expect(dateParts(AT('2025-09-06T20:00:00Z'))).toMatchObject({ date: '7 Sep 2025', dayMonth: 'Sun, 07 Sep', month: 'SEP' });
    expect(timeLabel(AT('2025-04-12T13:30:00Z'))).toBe('7:00 pm');
    expect(timeLabel(AT('2025-04-12T04:00:00Z'))).toBe('9:30 am');
  });

  test('a date from text', () => {
    expect(dateParts(dateFromText('Sat, 6 March 2032 at 11:00 AM IST')).date).toBe('6 Mar 2032');
    expect(dateParts(dateFromText('April 12, 2025')).date).toBe('12 Apr 2025');
    expect(dateParts(dateFromText('2025-04-12')).date).toBe('12 Apr 2025');
    expect(dateFromText('Sat, 12 Apr')).toBeNull();
  });

  test('a list item splits into its title and text', () => {
    expect(splitItem('Understanding Conflict Patterns: Discover why.')).toEqual({ title: 'Understanding Conflict Patterns', text: 'Discover why.' });
    expect(splitItem('2. Setting Boundaries with Love: Discover how.')).toEqual({ title: 'Setting Boundaries with Love', text: 'Discover how.' });
    expect(splitItem('No colon here')).toEqual({ title: '', text: 'No colon here' });
  });
});

const JOIN = 'https://meet.google.com/abc-defg-hij';
const EDITOR_ROW = {
  id: 'e1',
  slug: 'marital-conflict',
  status: 'published',
  seo_title: 'Marital Conflict Workshop | Koott',
  seo_description: 'The SEO line.',
  title: 'Marital Conflict Workshop',
  starts_at: '2031-04-12T13:30:00.000Z',
  ends_at: '2031-04-12T14:30:00.000Z',
  cancelled: false,
  cms_data: {
    sessionJoinUrl: JOIN,
    registerEventSlug: 'MyKoott-summer-workshops-2026',
    topic: 'Marital Conflict Workshop - April',
    posterUrl: '/design/events/poster.webp',
    hero: { body: 'Learn how to handle conflicts with care.' },
    speakers: { items: [{ name: 'Aswathy Usha Raman', designation: 'Chief Consultant Psychologist', experience: 'M. Phil. - PhD Scholar', image: '/a.webp' }] },
    whatIsThis: { body: 'Every relationship faces challenges.' },
    takeBack: { title: 'What You’ll Learn:', items: [{ text: 'Patterns: Why issues repeat.' }, { text: 'Listening' }] },
    secretSomething: 'not for the page',
  },
};

describe('toEventView', () => {
  test('an editor-built row: display fields only, in IST', () => {
    const v = toEventView(EDITOR_ROW);
    expect(v).toEqual({
      slug: 'marital-conflict',
      title: 'Marital Conflict Workshop - April',
      summary: 'Learn how to handle conflicts with care.',
      poster: '/design/events/poster.webp',
      host: { name: 'Aswathy Usha Raman', role: 'Chief Consultant Psychologist', credential: 'M. Phil. - PhD Scholar', photo: '/a.webp' },
      blocks: [
        { type: 'p', text: 'Every relationship faces challenges.' },
        { type: 'h3', text: 'What You’ll Learn:' },
        { type: 'steps', items: [{ title: 'Patterns', text: 'Why issues repeat.' }, { title: '', text: 'Listening' }] },
      ],
      startsAt: '2031-04-12T13:30:00.000Z',
      endsAt: '2031-04-12T14:30:00.000Z',
      cancelled: false,
      whenText: '',
      date: '12 Apr 2031',
      dayMonth: 'Sat, 12 Apr',
      weekday: 'Saturday',
      month: 'APR',
      day: '12',
      isoDay: '2031-04-12',
      time: '7:00 pm – 8:00 pm',
      startTime: '7:00 pm',
      online: true,
      place: 'Google Meet',
    });
  });

  test('never carries the join link, the registration slug or cms_data (security)', () => {
    const text = JSON.stringify(toEventView(EDITOR_ROW));
    expect(text).not.toContain(JOIN);
    expect(text).not.toContain('meet.google.com');
    expect(text).not.toContain('MyKoott-summer-workshops-2026');
    expect(text).not.toContain('secretSomething');
    expect(text).not.toMatch(/sessionJoinUrl|joinUrl|cms_data/);
  });

  test('koott.in’s backed-up event: its blocks, numbered paragraphs as one list, the Wix picture at full size', () => {
    const v = toEventView({
      slug: 'positive-parenting',
      starts_at: '2025-03-07T13:30:00.000Z',
      ends_at: '2025-03-07T14:30:00.000Z',
      cms_data: { sessionJoinUrl: JOIN },
      event: {
        title: 'Positive Parenting Workshop - March',
        description: 'Understand your child better.',
        image_url: 'https://static.wixstatic.com/media/a_b~mv2.png/v1/fill/w_1080,h_1080/a_b~mv2.png',
        when_text: '7 March 2025, 7:00 – 8:00 pm',
        location: { name: 'Google Meet', online: true },
        blocks: [
          { type: 'heading', level: 3, text: 'What You’ll Learn:' },
          { type: 'paragraph', text: '1. Understanding Your Child’s World: Explore the stages.' },
          { type: 'paragraph', text: '2. Effective Communication: Talk so they listen.' },
          { type: 'list', ordered: false, items: [{ text: 'How can I stay calm?' }] },
          { type: 'paragraph', text: 'Q&A at the end.' },
        ],
      },
    });
    expect(v.title).toBe('Positive Parenting Workshop - March');
    expect(v.poster).toBe('https://static.wixstatic.com/media/a_b~mv2.png');
    expect(v.host).toBeNull();
    expect(v.blocks).toEqual([
      { type: 'h3', text: 'What You’ll Learn:' },
      { type: 'steps', items: [{ title: 'Understanding Your Child’s World', text: 'Explore the stages.' }, { title: 'Effective Communication', text: 'Talk so they listen.' }] },
      { type: 'steps', items: [{ title: '', text: 'How can I stay calm?' }] },
      { type: 'p', text: 'Q&A at the end.' },
    ]);
    expect(v.dayMonth).toBe('Fri, 07 Mar');
    expect(JSON.stringify(v)).not.toContain(JOIN);
  });

  test('no times: the date text fills the tile, no time line', () => {
    const v = toEventView({ slug: 'fw', cms_data: { topic: 'Family workshop', date: 'Sat, 6 March 2032', time: '11:00 AM IST' } });
    expect(v).toMatchObject({ title: 'Family workshop', startsAt: null, date: '6 Mar 2032', month: 'MAR', day: '6', time: '', whenText: 'Sat, 6 March 2032, 11:00 AM IST' });
  });

  test('a cancelled row, a picture that is not a link, and a row with no slug', () => {
    expect(toEventView({ ...EDITOR_ROW, cancelled: true }).cancelled).toBe(true);
    expect(toEventView({ slug: 'x', cms_data: { topic: 'T', posterUrl: 'javascript:alert(1)' } }).poster).toBeNull();
    expect(toEventView({ cms_data: {} })).toBeNull();
    expect(toEventView(null)).toBeNull();
  });

  test('the list is sorted by start', () => {
    const later = { ...EDITOR_ROW, slug: 'later', starts_at: '2031-05-01T13:30:00.000Z', ends_at: null };
    expect(toEventViews([later, EDITOR_ROW, null, { slug: 'no-date', cms_data: { topic: 'X' } }]).map((v) => v.slug)).toEqual(['marital-conflict', 'later', 'no-date']);
  });
});

describe('the calendar file', () => {
  const ev = { slug: 'marital-conflict', title: 'Marital Conflict, Workshop; April', startsAt: '2031-04-12T13:30:00.000Z', endsAt: '2031-04-12T14:30:00.000Z', url: 'https://www.koott.in/events/marital-conflict', now: AT('2026-12-08T04:30:00Z') };

  test('its lines: UTC times, escaped text, the page as URL, no join link', () => {
    const ics = buildIcs(ev);
    expect(ics.split('\r\n')).toEqual(expect.arrayContaining([
      'BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'UID:marital-conflict@koott.in', 'DTSTAMP:20261208T043000Z',
      'DTSTART:20310412T133000Z', 'DTEND:20310412T143000Z', 'SUMMARY:Marital Conflict\\, Workshop\; April',
      'LOCATION:Google Meet', 'URL:https://www.koott.in/events/marital-conflict', 'END:VEVENT', 'END:VCALENDAR',
    ]));
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics).not.toContain('meet.google.com');
  });

  test('no end: one hour; long lines fold', () => {
    expect(buildIcs({ ...ev, endsAt: null })).toContain('DTEND:20310412T143000Z');
    const long = buildIcs({ ...ev, title: 'x'.repeat(200) });
    expect(long.split('\r\n').every((l) => l.length <= 75)).toBe(true);
  });

  test('helpers', () => {
    expect(icsStamp(AT('2025-01-02T03:04:05Z'))).toBe('20250102T030405Z');
    expect(icsText('a\\b;c,d\ne')).toBe('a\\\\b\;c\\,d\\ne');
    expect(icsFileName('Marital Conflict—April!')).toBe('marital-conflict-april.ics');
    expect(icsFileName('')).toBe('event.ics');
  });
});
