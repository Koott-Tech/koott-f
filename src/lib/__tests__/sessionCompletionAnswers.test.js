// Story 5.2: the completion forms' questions, what is required, what is sent, and what a
// pre-fill puts in and says. People are made up.
import {
  AGE_GROUPS, AWARENESS_LEVELS, CLIENT_STATUSES, CONCERN_DURATIONS, EMPTY_ANSWERS, INTAKE_QUESTIONS, TRIED_BEFORE,
  completionAnswers, detailsKeptNote, isCoupleSession, missingAnswers, prefillAnswers, prefillNote, prefilledDetails, shownAs, withStoredChoice,
} from '@/lib/sessionCompletionAnswers';

const INTAKE = {
  condition: 'Trouble sleeping', concern_duration: '3-6 months', therapy_trigger: 'A new job',
  therapy_awareness: 'Somewhat aware', tried_therapy_before: 'No', therapy_hesitation: 'Being judged',
  client_opening_statement: 'I am always tired',
};
const CLIENT = {
  sex: 'Female', pronouns: null, age: null, age_group: '25-34', location: 'Kochi',
  partner_sex: 'Male', partner_age_group: '35-44', partner_location: 'Thrissur',
};
const FOLLOW_UP = { session_id: 's1', client: CLIENT, previous: { session_id: 's0', date: '2027-01-04', intake: INTAKE } };
const filledBy = (data, opts) => prefillAnswers({ session_id: 's1', ...data }, { sessionId: 's1', ...opts });
const noteOf = (data, opts = {}) => prefillNote({ data, answers: filledBy(data, opts), ...opts });

test('the choices are production’s, letter for letter (they go to the sheet)', () => {
  expect(CLIENT_STATUSES).toEqual(['New', 'Follow up', 'Resumed after a pause']);
  expect(CONCERN_DURATIONS).toEqual(['Less than 3 months', '3-6 months', '6-12 months', '1+ year']);
  expect(AWARENESS_LEVELS).toEqual(['Very aware', 'Somewhat aware', 'Not much aware']);
  expect(TRIED_BEFORE).toEqual(['Yes', 'No']);
  expect(AGE_GROUPS).toEqual(['Under 18', '18-24', '25-34', '35-44', '45-54', '55-64', '65+']);
  expect(INTAKE_QUESTIONS.map((q) => q.field)).toEqual(Object.keys(INTAKE));
});

test.each([
  [{ session_type: 'couple' }, true],
  [{ session_type: 'package', package: { package_type: 'couple_package_3' } }, true],
  [{ session_type: 'package', wix_payload: { bookingType: 'Cpl x 3' } }, true],
  [{ session_type: 'individual', package: { package_type: 'package_6' } }, false],
  [null, false],
])('a couple session: %j → %s', (session, is) => expect(isCoupleSession(session)).toBe(is));

describe('required answers', () => {
  test('the client’s details, the seven intake questions and the operations message, in the form’s order', () => {
    expect(Object.keys(missingAnswers(EMPTY_ANSWERS))).toEqual([
      'client_age_group', 'client_sex', 'client_location', ...Object.keys(INTAKE), 'message_to_operations',
    ]);
    expect(missingAnswers({ ...EMPTY_ANSWERS, condition: '   ' }).condition).toBe('Required');
    expect(missingAnswers(EMPTY_ANSWERS).concern_duration).toBe('Pick one');
  });
  test('the partner’s details only for a couple; the client status never', () => {
    const couple = Object.keys(missingAnswers(EMPTY_ANSWERS, { couple: true }));
    expect(couple).toEqual(expect.arrayContaining(['partner_age_group', 'partner_sex', 'partner_location']));
    expect(couple).not.toContain('client_status');
  });
});

describe('what is sent', () => {
  test('known answers, trimmed; an empty one is left out, not sent as ""', () => {
    const sent = completionAnswers({ ...EMPTY_ANSWERS, condition: '  Stress ', therapy_trigger: '  ', client_age: '31', summary_notes: 'private' });
    expect(sent).toEqual({ condition: 'Stress' });
  });
  test('a value that was filled in and left alone goes exactly as it came; a changed one is trimmed', () => {
    const filled = { client_sex: 'female', client_location: ' Kochi ', client_age_group: '25-34', condition: 'Stress\n' };
    const shown = Object.fromEntries(Object.entries(filled).map(([f, v]) => [f, shownAs(f, v)]));
    expect(shown.client_sex).toBe('Female');
    expect(completionAnswers(shown, { filled })).toEqual(filled);
    expect(completionAnswers({ ...shown, client_sex: 'Male', client_location: ' Thrissur ', condition: '' }, { filled }))
      .toEqual({ client_sex: 'Male', client_location: 'Thrissur', client_age_group: '25-34' });
  });
  test('the partner’s details only in a couple session', () => {
    const values = { partner_sex: 'Male', client_sex: 'Female' };
    expect(completionAnswers(values)).toEqual({ client_sex: 'Female' });
    expect(completionAnswers(values, { couple: true })).toEqual(values);
  });
});

describe('the pre-fill', () => {
  test('a follow-up: details, "Follow up" and the last intake; nothing about this session', () => {
    expect(filledBy(FOLLOW_UP)).toEqual({
      client_age_group: '25-34', client_sex: 'Female', client_location: 'Kochi', client_status: 'Follow up', ...INTAKE,
    });
    expect(filledBy(FOLLOW_UP, { couple: true })).toMatchObject({ partner_sex: 'Male', partner_age_group: '35-44', partner_location: 'Thrissur' });
    const extra = { ...FOLLOW_UP, previous: { ...FOLLOW_UP.previous, summary: 'x', intake: { ...INTAKE, message_to_operations: 'x', summary_notes: 'x' } } };
    expect(filledBy(extra)).toEqual(filledBy(FOLLOW_UP));
  });
  test('a first session: no status, no intake', () => {
    expect(filledBy({ client: { ...CLIENT, sex: null }, previous: null })).toEqual({ client_age_group: '25-34', client_location: 'Kochi' });
    expect(filledBy({ client: null, previous: null })).toEqual({});
  });
  test('a stored value takes the form’s own spelling, and one that is no choice is kept and shown', () => {
    expect(shownAs('client_sex', 'female ')).toBe('Female');
    expect(shownAs('client_sex', 'Prefer not to say')).toBe('Prefer not to say');
    expect(shownAs('client_location', ' kochi')).toBe(' kochi'); // a text as it is
    expect(withStoredChoice(['Male', 'Female'], 'Prefer not to say')).toEqual(['Male', 'Female', 'Prefer not to say']);
    expect(withStoredChoice(['Male', 'Female'], 'Male')).toEqual(['Male', 'Female']);
  });
  test('an answer that names another session, or none, is a failure', () => {
    // previous.session_id ('s0') is the earlier session, never compared.
    expect(prefillAnswers(FOLLOW_UP, { sessionId: 's1' })).toMatchObject(INTAKE);
    for (const session_id of ['s2', undefined, null, '']) expect(() => prefillAnswers({ ...FOLLOW_UP, session_id }, { sessionId: 's1' })).toThrow();
  });
  test.each([[null], [undefined], [{}], [[]], ['']])('an answer without data (%j) is a failure, not "nothing stored"', (data) => {
    expect(() => prefillAnswers(data, { sessionId: 's1' })).toThrow();
  });
});

describe('what the form says about it', () => {
  test('all filled in, with the day in India', () => {
    expect(noteOf(FOLLOW_UP)).toEqual({
      tone: 'filled',
      text: 'Follow-up session — client details and intake answers are filled in from your last session on 4 Jan 2027. Check them and edit anything that has changed.',
    });
    // 01:00 on 1 Feb in India is still 31 Jan in UTC.
    expect(noteOf({ ...FOLLOW_UP, previous: { ...FOLLOW_UP.previous, date: '2027-01-31T19:30:00Z' } }).text).toContain('on 1 Feb 2027.');
    expect(noteOf({ ...FOLLOW_UP, previous: { ...FOLLOW_UP.previous, date: 'soon' } }).text).toContain('your last session.');
  });
  test('only a part: it says which, and what is left', () => {
    expect(noteOf({ client: { ...CLIENT, location: null }, previous: { date: '2027-01-04', intake: { condition: 'Stress' } } }).text)
      .toBe('Follow-up session — some client details and some intake answers are filled in from your last session on 4 Jan 2027. Check them and edit anything that has changed. Please fill in the rest.');
    expect(noteOf({ client: CLIENT, previous: { date: '2027-01-04', intake: null } }).text)
      .toBe('Follow-up session — client details are filled in from the client record. Check them and edit anything that has changed. The intake answers were not saved in earlier sessions, so please fill them in this time.');
  });
  test('a follow-up with nothing stored claims nothing', () => {
    const note = noteOf({ client: {}, previous: { date: '2027-01-04', intake: null } });
    expect(note.tone).toBe('empty');
    expect(note.text).toMatch(/no details were saved in earlier sessions/);
  });
  test('a first session: the record’s details, or nothing to say', () => {
    expect(noteOf({ client: CLIENT, previous: null }).text).toBe('Client details are filled in from the client record. Check them, and fill in the rest.');
    expect(noteOf({ client: {}, previous: null })).toBeNull();
  });
  test('what was typed first does not count as filled in', () => {
    expect(noteOf(FOLLOW_UP, { typed: new Set(['client_age_group', 'client_sex', 'client_location']) }).text).toMatch(/^Follow-up session — intake answers are filled in/);
    expect(noteOf(FOLLOW_UP, { typed: new Set(Object.keys(EMPTY_ANSWERS)) }).text).toMatch(/nothing else was filled in/);
  });
});

describe('details koott-b may replace', () => {
  test('prefilled holds the details exactly as the answer gave them; no empty one, no intake', () => {
    expect(prefilledDetails({ client: { ...CLIENT, sex: 'female', pronouns: 'she/her', age: 31, location: ' Kochi ', partner_sex: null, partner_location: '  ' }, previous: FOLLOW_UP.previous }))
      .toEqual({ client_sex: 'female', client_pronouns: 'she/her', client_age: 31, client_age_group: '25-34', client_location: ' Kochi ', partner_age_group: '35-44' });
    expect(prefilledDetails({ client: null, previous: null })).toEqual({});
  });
  test('one typed before the pre-fill came is not in it: the stored one never stood in the form', () => {
    expect(prefilledDetails(FOLLOW_UP, { typed: new Set(['client_location', 'partner_sex', 'condition']) }))
      .toEqual({ client_sex: 'Female', client_age_group: '25-34', partner_age_group: '35-44', partner_location: 'Thrissur' });
  });
  test('a detail emptied by hand is left out of what is sent, and prefilled still names it', () => {
    const values = { ...EMPTY_ANSWERS, ...filledBy(FOLLOW_UP), client_location: '' };
    expect(completionAnswers(values)).not.toHaveProperty('client_location');
    expect(prefilledDetails(FOLLOW_UP)).toMatchObject({ client_location: 'Kochi' });
  });
  test('the sentence names the details that stayed by their labels', () => {
    expect(detailsKeptNote(['client_location'])).toBe('The client record kept the Location it already had, not the one in the form.');
    expect(detailsKeptNote(['client_location', 'client_age_group', 'client_sex'])).toBe('The client record kept the Age Group, Gender and Location it already had, not the ones in the form.');
    expect(detailsKeptNote(['client_location', 'partner_location'], { couple: true })).toBe('The client record kept the Location (Person 1) and Location (Person 2) it already had, not the ones in the form.');
    for (const none of [[], undefined, null, 'client_location', ['something_else']]) expect(detailsKeptNote(none)).toBe('');
  });
});
