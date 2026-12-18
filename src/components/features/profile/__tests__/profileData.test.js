import {
  bookUrl, clock, concernLines, durationOf, faqs, firstNameOf, helpSegments, meetModes, qualifications, segmentOf, startsFrom,
} from '../profileData';
import { CANCELLATION_RULE } from '@/lib/policy';

// Story 3.2: how the profile reads a therapist record.

describe('helpSegments: Individual / Couple / Sexual / Child', () => {
  it('splits the conditions by segment, in Figma order, and leaves out empty segments', () => {
    const got = helpSegments(['anxiety', 'relationships', 'sleep', 'parenting']);
    expect(got.map((s) => s.key)).toEqual(['individual', 'couple', 'child']);
    expect(got[0].items).toEqual(['anxiety', 'sleep']);
    expect(got[1].items).toEqual(['relationships']);
    expect(got[2].items).toEqual(['parenting']);
  });

  it('gives one segment when only one has anything (the page then draws no switch)', () => {
    expect(helpSegments(['anxiety', 'grief'])).toHaveLength(1);
    expect(helpSegments([])).toEqual([]);
  });

  it('a psychiatrist has no Couple segment: those concerns read as Individual', () => {
    const got = helpSegments(['bipolar', 'relationships'], { psychiatrist: true });
    expect(got.map((s) => s.key)).toEqual(['individual']);
    expect(got[0].items).toEqual(['bipolar', 'relationships']);
  });

  it('an unknown value is Individual', () => {
    expect(segmentOf('something-new')).toBe('individual');
    expect(segmentOf('sexual-health')).toBe('sexual');
  });
});

describe('concernLines', () => {
  it('drops empty lines and leads with the concerns listed first in area_of_expertise', () => {
    const d = {
      area_of_expertise: ['depression', 'anxiety'],
      concern_lines: [
        { condition: 'anxiety', line: 'I worry all the time.' },
        { condition: 'sleep', line: 'I cannot sleep.' },
        { condition: 'depression', line: 'My mood is low.' },
        { condition: 'grief', line: '   ' },
      ],
    };
    expect(concernLines(d).map((c) => c.condition)).toEqual(['depression', 'anxiety', 'sleep']);
  });

  it('is empty with no concern_lines', () => {
    expect(concernLines({})).toEqual([]);
    expect(concernLines({ concern_lines: null })).toEqual([]);
  });
});

describe('startsFrom', () => {
  it('is the lowest single-session price', () => {
    const packages = [
      { package_type: 'individual', session_count: 1, price: 1500 },
      { package_type: 'couple', session_count: 1, price: 2500 },
      { package_type: 'package_3', session_count: 3, price: 4200 },
    ];
    expect(startsFrom({ packages, price: 1800 })).toBe(1500);
  });
  it('falls back to the record price, and is 0 when not bookable or unpriced', () => {
    expect(startsFrom({ packages: [], price: 1200 })).toBe(1200);
    expect(startsFrom({ packages: [], price: 1200, bookable: false })).toBe(0);
    expect(startsFrom({ packages: [] })).toBe(0);
  });
});

describe('faqs', () => {
  it('answers a question about cancelling with the one cancellation rule', () => {
    const got = faqs({
      faq_question_1: 'Can I cancel or reschedule?', faq_answer_1: 'Yes, up to 48 hours before.',
      faq_question_2: 'Is it private?', faq_answer_2: 'Yes.',
      faq_question_3: '  ',
    });
    expect(got).toEqual([
      { q: 'Can I cancel or reschedule?', a: CANCELLATION_RULE },
      { q: 'Is it private?', a: 'Yes.' },
    ]);
  });
});

describe('the rest', () => {
  it('meetModes: Figma order, In person with the city', () => {
    expect(meetModes({ session_modes: ['in_person', 'online', 'chat'], city: 'Kochi' }).map((m) => m.label))
      .toEqual(['Video call', 'Chat', 'In person · Kochi']);
    expect(meetModes({ session_modes: ['in_person'] }).map((m) => m.label)).toEqual(['In person']);
  });
  it('qualifications, durations, clock and booking links', () => {
    expect(qualifications({ pg_college: 'MSc, Kerala', phd_college: ' ' })).toEqual([{ title: 'Post-graduation', sub: 'MSc, Kerala' }]);
    expect(durationOf({ meta: '2 min · Video' })).toBe('2 min');
    expect(durationOf({ meta: 'Video' })).toBe('');
    expect(durationOf({ duration: '1:12' })).toBe('1:12');
    expect(clock(42.3)).toBe('0:42');
    expect(clock(0)).toBe('');
    expect(bookUrl('/book/x', { kind: 'couple', slot: { date: '2026-12-08', time: '15:00' } })).toBe('/book/x?type=couple&date=2026-12-08&time=15%3A00');
    expect(bookUrl('/book/x', { kind: 'individual' })).toBe('/book/x');
    // The Book bar (P3): the date step, with the type always named.
    expect(bookUrl('/book/x', { kind: 'individual', step: 'date' })).toBe('/book/x?type=individual&step=date');
    expect(bookUrl('/book/x', { kind: 'psychiatry_30', step: 'date' })).toBe('/book/x?type=psychiatry_30&step=date');
    expect(bookUrl('/book/x', { step: 'date' })).toBe('/book/x?type=individual&step=date');
  });
});

describe('firstNameOf (P5)', () => {
  it.each([
    ['Dr. Sangeetha O S', 'Sangeetha'],
    ['K Watson', 'Watson'],
    ['Anu', 'Anu'],
    ['Dr K. R.', 'Dr'],
    ['Doctor Meera Nair', 'Meera'],
    ['Ms. A. B. Priya', 'Priya'],
    ['PROF. Ravi Menon', 'Ravi'],
    ['mrs Lakshmi', 'Lakshmi'],
  ])('%s → %s', (name, first) => {
    expect(firstNameOf({ name })).toBe(first);
  });
  it('reads first_name/last_name and falls back to "them"', () => {
    expect(firstNameOf({ first_name: 'Dr.', last_name: 'Asha Pillai' })).toBe('Asha');
    expect(firstNameOf({})).toBe('them');
  });
});
