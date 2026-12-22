// Story 5.1: the page's half of koott-b's contract (messages, keys, the body, the answers).
import { bigFive } from '../content/bigFive';
import { dass21 } from '../content/dass21';
import { kalyanaRaman } from '../content/kalyanaRaman';
import { UNCLEAR, answerError, answerErrors, detailErrors, readOutcome, requestBody, stepOf } from '../submission';

const KEY = '3f2b8c1e-5a4d-4c7b-9e10-6d2f8a7b9c01';
const form = (over = {}) => ({
  partner: 'A', agreedAt: '2026-12-08T04:30:00.000Z', email: 'test.person@example.com', name: 'Test Person',
  phone: '+91 98765 00000', dob: '1990-05-03', sex: 'Female', answers: {}, ...over,
});
const NOT_EMAIL = 'Please enter a valid email address so your psychologist can reach you about this assessment.';

beforeAll(() => jest.useFakeTimers({ now: new Date('2026-12-08T19:00:00Z') })); // 9 Dec in India
afterAll(() => jest.useRealTimers());

test('a good form has no errors; an empty one has one message per field', () => {
  expect(detailErrors(form(), kalyanaRaman)).toEqual({});
  expect(detailErrors(form({ partner: null, agreedAt: null, email: '', name: ' ', phone: '', dob: '', sex: null }), kalyanaRaman)).toEqual({
    partner: 'Please choose Partner A or Partner B.',
    consent: 'Please tick the box to confirm you have read the informed consent.',
    email: NOT_EMAIL,
    name: 'Please enter your name.',
    phone: 'Please enter your mobile number.',
    dob: 'Please enter your date of birth.',
    sex: 'Please select an option for sex.',
  });
  expect(detailErrors(form({ partner: null }), dass21)).toEqual({});
});

test.each([
  ['name', 'x'.repeat(121), 'Please use at most 120 characters.'],
  ['name', 'Test\u0007Person', 'Please enter a valid name.'],
  ['email', 'test.person@example', NOT_EMAIL],
  ['email', `${'x'.repeat(110)}@example.com`, 'Please use at most 120 characters.'],
  ['phone', '98765', 'Please enter a valid mobile number.'],
  ['phone', '98765 00000 ext 1', 'Please enter a valid mobile number.'],
  ['phone', '1'.repeat(41), 'Please use at most 40 characters.'],
  ['dob', '2026-02-31', 'Please enter a valid date of birth.'],
  ['dob', '2026-12-10', 'Your date of birth cannot be in the future.'],
  ['dob', '1899-12-31', 'Please check your date of birth.'],
  ['sex', 'Unknown', 'Please select an option for sex.'],
])('%s refused: %s', (field, value, message) => {
  expect(detailErrors(form({ [field]: value }), dass21)).toEqual({ [field]: message });
});
test('today in India is a date of birth, not the future', () => {
  expect(detailErrors(form({ dob: '2026-12-09' }), dass21)).toEqual({});
});

test('answers: 0 counts as an answer; written ones have koott-b’s limits', () => {
  expect(answerError(dass21, 0)).toBeNull();
  expect(answerError(dass21, undefined)).toBe('Please answer this question.');
  expect(answerError(kalyanaRaman, '  \n ')).toBe('Please answer this question.');
  expect(answerError(kalyanaRaman, 'x'.repeat(5000))).toBeNull();
  expect(answerError(kalyanaRaman, 'x'.repeat(5001))).toBe('Please shorten this answer to 5000 characters.');
  expect(answerError(kalyanaRaman, `x${'\n'.repeat(99)}`)).toBeNull();
  expect(answerError(kalyanaRaman, `x${'\n'.repeat(100)}`)).toBe('Please shorten this answer to 100 lines.');
  expect(answerError(kalyanaRaman, 'half \uD83D pair')).toBe('This answer has characters we cannot store.');
  expect(answerError(kalyanaRaman, 'whole 😀 pair')).toBeNull();
  expect(Object.keys(answerErrors(bigFive, { 1: 3 }))).toHaveLength(43);
  expect(answerErrors(kalyanaRaman, {})['answers.3.1']).toBe('Please answer this question.');
});

test('the body holds the contract’s fields and nothing else', () => {
  const answers = { 1: 0, 2: 3 };
  expect(requestBody(dass21, form({ answers, name: ' Test Person ' }), KEY)).toEqual({
    request_key: KEY, name: 'Test Person', email: 'test.person@example.com', phone: '+91 98765 00000', dob: '1990-05-03',
    sex: 'Female', consent: { agreed: true, agreedAt: '2026-12-08T04:30:00.000Z' }, answers,
  });
  const written = Object.fromEntries(kalyanaRaman.questions.map((q) => [q.key, ` answer ${q.key}\n`]));
  const body = requestBody(kalyanaRaman, form({ answers: written, partner: 'B' }), KEY);
  expect(body.partner).toBe('B');
  expect(body.answers).toHaveLength(10);
  expect(body.answers.every((area) => area.length === 3)).toBe(true);
  expect(body.answers[3][1]).toBe(' answer 3.1\n');
});

test('each key of errors has its step', () => {
  expect(['consent', 'email', 'partner', 'dob', 'answers.7', 'answers.3.1', 'form', 'answers', 'request_key'].map(stepOf))
    .toEqual(['intro', 'intro', 'intro', 'details', 'questions', 'questions', null, null, null]);
});

describe('what koott-b’s answer means', () => {
  const refusal = (code, message, more) => ({ success: false, code, message, ...more });
  test('200', () => {
    expect(readOutcome(200, { success: true, message: 'Received.', data: { received: true } })).toEqual({ done: 'Received.' });
    expect(readOutcome(200, null)).toBe(UNCLEAR);
    expect(readOutcome(200, {})).toBe(UNCLEAR);
  });
  test('400 with fields, and without', () => {
    const errors = { name: 'Please enter your name.', 'answers.7': 'Please answer this question.', form: 'x' };
    expect(readOutcome(400, refusal('VALIDATION_FAILED', 'Please check your details and answers.', { errors })))
      .toEqual({ errors: { name: errors.name, 'answers.7': errors['answers.7'] }, notice: 'Please check your details and answers.', newKey: false });
    expect(readOutcome(400, refusal('VALIDATION_FAILED', 'm', { errors: { request_key: 'x' } })))
      .toEqual({ notice: expect.stringContaining('were not sent'), newKey: true });
    // A field koott-b does not take is the page's fault, not the person's: no field to point at.
    expect(readOutcome(400, refusal('VALIDATION_FAILED', 'm', { errors: { form: 'This form sent something koott-b does not take.' } })))
      .toEqual({ notice: expect.stringContaining('were not sent'), newKey: false });
    expect(readOutcome(400, refusal('BAD_REQUEST', 'We could not read what was sent.')).notice).toMatch(/^We could not read what was sent\. .*still on this page/);
  });
  test.each([
    [409, true, 'Your earlier responses were already received. To send these as well, please submit again.'],
    [413, false, 'Your responses are too long to send. Please shorten the longest answers.'],
    [429, false, 'Too many requests, please try again later.'],
    [500, false, 'Something went wrong'],
  ])('%i: koott-b’s message; a new key only after 409', (status, newKey, message) => {
    const outcome = readOutcome(status, refusal('X', message));
    expect(outcome.notice.startsWith(message)).toBe(true);
    expect(Boolean(outcome.newKey)).toBe(newKey);
    expect(outcome.done).toBeUndefined();
  });
  // A changed form has a new request_key, so koott-b may keep the first one and the changed one.
  test('no answer: a repeat is safe only while nothing is changed, and the words say both', () => {
    expect(UNCLEAR.notice).toMatch(/again as they are, we will not receive them twice\. If you change something first, we may receive both versions\./);
    expect(UNCLEAR.newKey).toBeUndefined();
  });
  test('503 NOT_SAVED says so; any other 503, or one that is not JSON, does not claim it', () => {
    const said = 'We could not save your responses just now. They are still on this page: please try again in a minute.';
    expect(readOutcome(503, refusal('NOT_SAVED', said))).toEqual({ notice: said });
    expect(readOutcome(503, refusal('X', 'Busy'))).toBe(UNCLEAR);
    expect(readOutcome(502, null)).toBe(UNCLEAR);
    expect(readOutcome(429, null)).toBe(UNCLEAR);
    expect(readOutcome(413, null).notice).toMatch(/too long to send/);
  });
});
