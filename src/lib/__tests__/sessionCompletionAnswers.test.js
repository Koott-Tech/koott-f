// Story 5.2: the completion forms' questions, what is required, what is sent, and what a
// pre-fill puts in and says. People are made up.
import {
  AGE_GROUPS, AWARENESS_LEVELS, CLIENT_STATUSES, CONCERN_DURATIONS, EMPTY_ANSWERS, INTAKE_QUESTIONS, TRIED_BEFORE,
  PREFILL_FAILED, completionAnswers, completionTexts, detailsKeptNote, isCoupleSession, missingAnswers, ownAnswers, prefillAnswers, prefillNote,
  prefilledDetails, savedCompletion, savedFiles, savedHint, shownAs, staffCompletion, unchangedAnswers, withStoredChoice,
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

describe('a session that was completed before and undone', () => {
  const FILE = { filename: 'plan.pdf', url: '/files/plan.pdf' };
  const OWN = { ...FOLLOW_UP, own: {
    summary: 'We spoke about sleep', message_to_therapists: 'Sleep diary helps', message_to_operations: 'Book the next one',
    attachments: [FILE], intake: { ...INTAKE, condition: 'Own concern' },
  } };
  test('its own answers and texts are filled in, and nothing of the previous session', () => {
    expect(filledBy(OWN)).toEqual({
      client_age_group: '25-34', client_sex: 'Female', client_location: 'Kochi', ...INTAKE, condition: 'Own concern',
      summary: 'We spoke about sleep', report: 'Sleep diary helps', message_to_operations: 'Book the next one',
    });
    expect(filledBy({ ...OWN, own: { ...OWN.own, client_status: 'New' } }).client_status).toBe('New');
    // A part that was not stored stays empty; the previous session's is not put in its place.
    const half = filledBy({ ...OWN, own: { ...OWN.own, summary: null, intake: { condition: 'Own concern' } } });
    for (const absent of ['summary', 'client_status', 'therapy_trigger']) expect(half).not.toHaveProperty(absent);
    expect(savedFiles(OWN)).toEqual([FILE]);
    for (const none of [FOLLOW_UP, { ...FOLLOW_UP, own: null }]) expect(savedFiles(none)).toEqual([]);
  });
  test('the form says so', () => {
    expect(noteOf(OWN).text).toBe('This session was completed before — what was saved then is filled in. Check it and edit anything that has changed.');
    expect(noteOf({ ...OWN, own: { ...OWN.own, intake: null } }).text).toMatch(/has changed\. Please fill in the rest\.$/);
    const nothing = noteOf({ ...OWN, own: { summary: null, message_to_therapists: '', message_to_operations: null, attachments: [], intake: null } });
    expect(nothing).toEqual({ tone: 'empty', text: 'This session was completed before, but no answers were saved then. Client details are filled in from the client record. Please fill in the rest.' });
    // Everything stored had been typed over by the time it came: it does not say that nothing was saved.
    const answers = filledBy(OWN);
    expect(prefillNote({ data: { ...OWN, own: { ...OWN.own, attachments: [] } }, answers, typed: new Set(Object.keys(answers)) })).toEqual({
      tone: 'filled', text: 'This session was completed before. What you had already typed is kept; the text saved then is shown beside it.',
    });
  });
  test('unchanged: its own answers that go back as they came; none that was edited, emptied or came after typing', () => {
    const filled = { ...filledBy({ ...OWN, own: { ...OWN.own, client_status: 'new' } }) };
    const own = ownAnswers(OWN, filled);
    const shown = Object.fromEntries(Object.entries(filled).map(([f, v]) => [f, shownAs(f, v)]));
    const all = ['client_status', 'summary', 'message_to_therapists', 'message_to_operations', ...Object.keys(INTAKE)];
    expect(unchangedAnswers(shown, { own, filled })).toEqual(all);
    expect(unchangedAnswers({ ...shown, summary: 'Edited', condition: ' ' }, { own, filled })).toEqual(all.filter((f) => !['summary', 'condition'].includes(f)));
    const { report, ...late } = filled;
    expect(unchangedAnswers(shown, { own, filled: late })).not.toContain('message_to_therapists');
    expect(unchangedAnswers(filledBy(FOLLOW_UP), { own: {}, filled: filledBy(FOLLOW_UP) })).toEqual([]);
  });
  test('beside a box: an emptied text stays stored; one that came after typing is shown', () => {
    const own = ownAnswers(OWN, filledBy(OWN));
    expect(own).toMatchObject({ summary: 'We spoke about sleep', condition: 'Own concern' });
    expect(own).not.toHaveProperty('client_location'); // the client's record, which koott-b guards by `prefilled`
    expect(ownAnswers(FOLLOW_UP, filledBy(FOLLOW_UP))).toEqual({});
    expect(savedHint('summary', '', { filled: own })).toBe('Left empty, the saved text stays.');
    expect(savedHint('summary', 'New', { filled: own })).toBe('');
    expect(savedHint('summary', '', {})).toBe('');
    expect(savedHint('condition', '', { filled: own, required: true })).toBe('');
    expect(savedHint('summary', 'New', { unseen: own })).toBe('Already saved for this session: “We spoke about sleep”. What you write here replaces it.');
  });
  test('its texts go back as they came, a changed one trimmed, an emptied one not at all', () => {
    const filled = { summary: ' We spoke ', report: 'Diary\n', message_to_operations: 'Book' };
    expect(completionTexts({ ...EMPTY_ANSWERS, ...filled, attachments: [], summary_notes: ' mine ' }, { filled })).toEqual({
      summary: ' We spoke ', report: 'Diary\n\n\n--- Message to Operations ---\nBook', summary_notes: 'mine',
    });
    expect(completionTexts({ summary: ' ', report: ' Diary ', message_to_operations: '' }, { filled })).toEqual({ report: 'Diary' });
  });
});

describe('the admin’s form', () => {
  const FILE = { filename: 'plan.pdf', url: '/files/plan.pdf' };
  const FILES = '--- Operation Attachments ---\n- [plan.pdf]: /files/plan.pdf';
  const REPORT = `Diary helps\n\n--- Message to Operations ---\nBook the next one\n\n${FILES}`;
  const OLD = { id: 's1', client: { first_name: 'Meera' }, summary: 'We spoke ', report: REPORT };
  const NEW = { ...OLD, client: { ...OLD.client, ...CLIENT }, client_status: 'New', to_operation: 'Book the next one', ...INTAKE, has_private_notes: false };
  /** What is sent when the form opened on this record and `edits` were made in it. */
  const sent = (session, edits = {}) => {
    const saved = savedCompletion(session);
    const shown = Object.fromEntries(Object.entries(saved.filled).map(([f, v]) => [f, shownAs(f, v)]));
    return staffCompletion({ ...EMPTY_ANSWERS, attachments: [], summary_notes: '', ...shown, ...edits }, { saved });
  };

  test('what was filled in and left alone, or emptied, is not sent: a newer one, saved meanwhile, stays', () => {
    expect(sent(NEW)).toEqual({});
    expect(sent(NEW, { summary: '', client_location: ' ', condition: '' })).toEqual({});
    expect(sent({ ...NEW, client: { ...CLIENT, sex: 'female' } })).toEqual({}); // shown as "Female"
  });
  test('a change goes alone; koott-b joins the report part by part', () => {
    expect(sent(NEW, { report: ' Diary and rest ', client_location: 'Thrissur', attachments: [{ filename: 'new.pdf', url: '/files/new.pdf' }] })).toEqual({
      client_location: 'Thrissur', prefilled: { client_location: 'Kochi' }, report: 'Diary and rest\n\n--- Operation Attachments ---\n- [new.pdf]: /files/new.pdf',
    });
  });
  test('a corrected detail goes with the one the form was opened with, exactly as it came, an empty one too', () => {
    const record = { ...NEW, client: { ...CLIENT, sex: 'female', location: null } };
    expect(sent(record, { client_sex: 'Male', client_location: 'Thrissur' })).toEqual({
      client_sex: 'Male', client_location: 'Thrissur', prefilled: { client_sex: 'female', client_location: null },
    });
    // A detail the record has no field for was not seen: koott-b keeps a stored one.
    expect(sent({ ...NEW, client: { sex: 'Female' } }, { client_location: 'Thrissur' })).toEqual({ client_location: 'Thrissur' });
    expect(sent(NEW, { condition: 'Sleep' })).not.toHaveProperty('prefilled');
    expect(sent({ ...OLD, client: CLIENT }, { client_location: 'Thrissur' })).not.toHaveProperty('prefilled');
  });
  test('the API from before, which blanks the summary and the report it does not get: they go back as they were', () => {
    expect(sent(OLD)).toEqual({ summary: 'We spoke ', report: REPORT });
    expect(sent(OLD, { summary: '', report: '', message_to_operations: '' })).toEqual({ summary: 'We spoke ', report: REPORT });
    // Letter for letter, also a line under Attachments that is not in the form's own format.
    const typed = `${REPORT}\nScan follows by post`;
    expect(sent({ ...OLD, report: typed })).toEqual({ summary: 'We spoke ', report: typed });
    expect(sent(OLD, { message_to_operations: 'Call' })).toEqual({
      summary: 'We spoke ', message_to_operations: 'Call', report: `Diary helps\n\n--- Message to Operations ---\nCall\n\n${FILES}`,
    });
    // The columns can be there before the new completion is.
    expect(sent({ ...OLD, client_status: null, condition: 'Sleep' })).toEqual({ summary: 'We spoke ', report: REPORT });
  });
  test('no field for any answer is not the same as an empty one', () => {
    expect(savedCompletion(OLD).answersMissing).toBe(true);
    for (const there of [{ ...OLD, to_operation: null }, { ...OLD, client: { location: null } }, NEW]) expect(savedCompletion(there).answersMissing).toBe(false);
    expect(savedCompletion(NEW).files).toEqual([FILE]);
  });
});

describe('what the form says about it', () => {
  test('when it failed: also that saved texts are not shown', () => {
    expect(PREFILL_FAILED).toMatch(/details, earlier answers and any texts already saved for this session, so nothing was filled in/);
    expect(PREFILL_FAILED).toMatch(/a new text replaces a saved one/);
  });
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
