// Story 5.1: the account sub-pages' rules, out of the old page files. Dates are India's
// whatever the machine's zone: run under TZ=UTC (CI) and TZ=America/Los_Angeles, where
// the old `new Date('YYYY-MM-DD')` read the day before.
import {
  hasFeedback, nameParts, packagesOf, profileFormOf, profilePayload, purchasedDay, receiptDay, receiptKind, receiptTime,
  receiptsOf, remainingLine, reportDay, reportTime, reportsOf, splitPhone, summaryOf,
} from '../subpageData';

describe('dates and times are India\'s', () => {
  test('a receipt\'s session day and time read as today\'s words', () => {
    expect(receiptDay('2026-11-26')).toBe('26 November 2026');
    expect(receiptDay('2026-11-26T00:00:00.000Z')).toBe('26 November 2026');
    // en-IN's am/pm case is the ICU's (the browser's), as it was; the hour is India's.
    expect(receiptTime('18:00:00')).toMatch(/^06:00 (pm|PM)$/);
    expect(receiptTime('09:05')).toMatch(/^09:05 (am|AM)$/);
    expect(receiptDay('')).toBe('');
  });

  test('a report\'s day and time read as today\'s words', () => {
    expect(reportDay('2026-10-14')).toBe('October 14, 2026');
    expect(reportTime('19:30:00')).toBe('7:30 PM');
    expect(reportTime('00:15:00')).toBe('12:15 AM');
    expect(reportTime('12:00:00')).toBe('12:00 PM');
    expect(reportDay(null)).toBe('N/A');
    expect(reportTime(undefined)).toBe('N/A');
  });

  test('the first day of a month stays that day west of Greenwich', () => {
    expect(receiptDay('2026-12-01')).toBe('1 December 2026');
    expect(reportDay('2026-12-01')).toBe('December 1, 2026');
  });

  test('a pack bought just after midnight in India is that India day', () => {
    // 19:00 UTC on 20 Nov is 00:30 IST on 21 Nov (and still the 20th in UTC and LA).
    expect(purchasedDay('2026-11-20T19:00:00.000Z')).toBe('21 Nov 2026');
    expect(purchasedDay('2026-11-20T18:29:00.000Z')).toBe('20 Nov 2026');
  });
});

describe('Packages', () => {
  test('counts as today: the row\'s, else the catalogue\'s; remaining defaults to one fewer', () => {
    const rows = packagesOf({ data: { clientPackages: [
      { id: 'a', total_sessions: 6, remaining_sessions: 3 },
      { id: 'b', package: { session_count: 4 } },
      { id: 'c', total_sessions: 0, package: { session_count: 3 } },
    ] } });
    expect(rows.map((r) => [r.total_sessions, r.remaining_sessions])).toEqual([[6, 3], [4, 3], [0, 0]]);
    expect(packagesOf({ data: {} })).toEqual([]);
    expect(remainingLine(3)).toBe('3 sessions remaining');
    expect(remainingLine(1)).toBe('1 session remaining');
    expect(remainingLine(0)).toBe('No sessions remaining');
  });
});

describe('Receipts', () => {
  test('the list is the answer\'s data; the kind as today', () => {
    expect(receiptsOf({ data: [{ id: 'r' }] })).toEqual([{ id: 'r' }]);
    expect(receiptsOf({ data: null })).toEqual([]);
    expect(receiptKind({ session_type: 'package', package_session_count: 6 })).toBe('Package of 6');
    expect(receiptKind({ session_type: 'individual' })).toBe('Individual');
  });
});

describe('Reports', () => {
  test('the summary, never the report or any notes', () => {
    const others = { summary_notes: 'PRIVATE notes', session_notes: 'PRIVATE\n\n--- Report ---\nFor therapists', report: 'For therapists', session_report: 'For therapists' };
    expect(summaryOf({ ...others, summary: 'The summary' })).toBe('The summary');
    expect(summaryOf({ session_summary: 'Older summary' })).toBe('Older summary');
    expect(summaryOf(others)).toBe('');
  });

  test('feedback is words or stars; free assessments are left out of the list and the count', () => {
    expect(hasFeedback({ rating: 4 })).toBe(true);
    expect(hasFeedback({ feedback: 'Good' })).toBe(true);
    expect(hasFeedback({})).toBe(false);
    const out = reportsOf({ data: { sessions: [{ id: 1 }, { id: 2, session_type: 'free_assessment' }, { id: 3 }], pagination: { total: 12 } } });
    expect(out.rows.map((r) => r.id)).toEqual([1, 3]);
    expect(out.total).toBe(11);
    expect(out.pages).toBe(3);
  });
});

describe('Personal details', () => {
  test('fills the name in one piece, the number split, Verified only once koott-b verified it', () => {
    expect(profileFormOf({ first_name: 'Asha', last_name: 'Menon', email: 'asha@example.test', phone_number: '+919876543210', phone_verified_at: '2026-12-01T00:00:00Z', child_name: 'Anu' }))
      .toEqual({ name: 'Asha Menon', first_name: 'Asha', country_code: '+91', phone_number: '9876543210', email: 'asha@example.test', verified: true });
    expect(profileFormOf({ phone_number: '919876543210' }).verified).toBe(false);
    expect(profileFormOf({ phone_verified_at: '2026-12-01T00:00:00Z' }).verified).toBe(false);
    expect(profileFormOf(null)).toEqual({ name: '', first_name: '', country_code: '+91', phone_number: '', email: '', verified: false });
  });

  test('one name field, the stored split kept: "Mary Ann" stays a first name', () => {
    const mary = { first_name: 'Mary Ann', last_name: 'Jose' };
    expect(nameParts('Mary Ann Jose', mary)).toEqual(mary);
    expect(nameParts(' Mary Ann  Joseph ', mary)).toEqual({ first_name: 'Mary Ann', last_name: 'Joseph' });
    expect(nameParts('Mary Ann', mary)).toEqual({ first_name: 'Mary Ann', last_name: '' });
    expect(nameParts('Asha Devi Menon', mary)).toEqual({ first_name: 'Asha', last_name: 'Devi Menon' });
    expect(nameParts('Annie Jose', { first_name: 'Ann' })).toEqual({ first_name: 'Annie', last_name: 'Jose' });
  });

  test('a number with another offered code keeps that code, so an unchanged save sends it back as it was', () => {
    expect(splitPhone('+447700900123')).toEqual({ country_code: '+44', phone_number: '7700900123' });
    expect(splitPhone('+971501234567')).toEqual({ country_code: '+971', phone_number: '501234567' });
    expect(splitPhone('9876543210')).toEqual({ country_code: '+91', phone_number: '9876543210' });
    const form = profileFormOf({ first_name: 'A', phone_number: '+447700900123' });
    expect(profilePayload(form, { withPhone: true }).phone_number).toBe('+447700900123');
  });

  test('the save body holds only what the screen shows: nothing that is kept elsewhere is cleared', () => {
    const form = profileFormOf({ first_name: 'Asha', last_name: 'Menon', phone_number: '+919876543210', child_name: 'Anu', child_age: 9, gender: 'female', year_of_birth: 1990 });
    expect(profilePayload(form)).toEqual({ first_name: 'Asha', last_name: 'Menon' });
    expect(profilePayload(form, { withPhone: true })).toEqual({ first_name: 'Asha', last_name: 'Menon', phone_number: '+919876543210' });
  });
});
