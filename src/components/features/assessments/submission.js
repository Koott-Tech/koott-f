/**
 * One submission of a public assessment (story 5.1): the page's half of koott-b's contract,
 * kept apart from the screens so Jest can check it. HEALTH DATA: nothing here logs.
 *
 * The rules, the messages and the keys of `errors` are koott-b's (utils/assessments/submission.js
 * there). They run here first, because a refused request counts toward the visitor's 20 an hour.
 *
 *   detailErrors(form, page)     { consent, partner, email, name, phone, dob, sex }: message
 *   answerError(page, value)     the message for one answer, or null
 *   answerErrors(page, answers)  { 'answers.7': message, … }
 *   stepOf(key)                  the step a key of `errors` is on
 *   requestBody(page, form, key) what is sent
 *   readOutcome(status, json)    what koott-b's answer means for the page
 */
import { SUPPORT_EMAIL } from '@/lib/contact';

export const MAX_LINE = 120;
export const MAX_PHONE = 40;
export const MAX_ANSWER = 5000;
export const MAX_ANSWER_LINES = 100;
export const SEXES = ['Female', 'Male', 'Other', 'Prefer not to say'];

export const EMPTY_FORM = { partner: null, agreedAt: null, email: '', name: '', phone: '', dob: '', sex: null, answers: {} };

/** Something is filled in that leaving the page would lose; a ticked box alone is not. */
export const hasAnswers = ({ agreedAt, answers, ...details }) => Object.keys(answers).length > 0 || Object.values(details).some(Boolean);

/** Which fields each step asks for, in the page's order. */
export const STEP_FIELDS = { intro: ['partner', 'consent', 'email'], details: ['name', 'phone', 'dob', 'sex'] };
export const STEPS = ['intro', 'details', 'questions', 'review', 'done'];

export function stepOf(key) {
  if (key.startsWith('answers.')) return 'questions';
  return Object.keys(STEP_FIELDS).find((step) => STEP_FIELDS[step].includes(key)) ?? null;
}

// Text koott-b can store and print: no control character but tab and line break, no half of a pair.
const CONTROL = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/;
const HALF_PAIR = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
const isPlainText = (v) => !CONTROL.test(v) && !HALF_PAIR.test(v);
const isOneLine = (v) => isPlainText(v) && !/[\t\r\n\u2028\u2029]/.test(v);
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const isPhone = (v) => {
  const digits = v.replace(/\D/g, '').length;
  return /^[+\d(][\d\s().-]*$/.test(v) && digits >= 10 && digits <= 13;
};

function lineError(given, { max, empty, wrong, valid = () => true }) {
  if (given.length > max) return `Please use at most ${max} characters.`;
  const v = given.trim();
  if (!v) return empty;
  return isOneLine(v) && valid(v) ? null : wrong;
}

/** Today in India, 'YYYY-MM-DD'. */
const todayInIndia = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

function dobError(dob) {
  if (!dob) return 'Please enter your date of birth.';
  const day = /^\d{4}-\d{2}-\d{2}$/.test(dob) ? new Date(`${dob}T00:00:00Z`) : new Date(NaN);
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== dob) return 'Please enter a valid date of birth.';
  if (dob > todayInIndia()) return 'Your date of birth cannot be in the future.';
  return dob < '1900-01-01' ? 'Please check your date of birth.' : null;
}

const NOT_EMAIL = 'Please enter a valid email address so your psychologist can reach you about this assessment.';

/** { field: message } for the consent and the personal details; empty when they may go. */
export function detailErrors(form, page) {
  const found = {
    partner: page.askPartner && !['A', 'B'].includes(form.partner) ? 'Please choose Partner A or Partner B.' : null,
    consent: form.agreedAt ? null : 'Please tick the box to confirm you have read the informed consent.',
    email: lineError(form.email, { max: MAX_LINE, empty: NOT_EMAIL, wrong: NOT_EMAIL, valid: isEmail }),
    name: lineError(form.name, { max: MAX_LINE, empty: 'Please enter your name.', wrong: 'Please enter a valid name.' }),
    phone: lineError(form.phone, { max: MAX_PHONE, empty: 'Please enter your mobile number.', wrong: 'Please enter a valid mobile number.', valid: isPhone }),
    dob: dobError(form.dob),
    sex: SEXES.includes(form.sex) ? null : 'Please select an option for sex.',
  };
  return Object.fromEntries(Object.entries(found).filter(([, message]) => message));
}

/** Written answers only: longer than koott-b takes? (Shown while typing, before anything is sent.) */
export function tooLong(value = '') {
  if (value.length > MAX_ANSWER) return `Please shorten this answer to ${MAX_ANSWER} characters.`;
  return value.split(/\r\n|\r|\n/).length > MAX_ANSWER_LINES ? `Please shorten this answer to ${MAX_ANSWER_LINES} lines.` : null;
}

export const isAnswered = (page, value) => (page.options ? Number.isInteger(value) : Boolean(value?.trim()));

export function answerError(page, value) {
  if (!isAnswered(page, value)) return 'Please answer this question.';
  if (page.options) return null;
  return tooLong(value) ?? (isPlainText(value) ? null : 'This answer has characters we cannot store.');
}

export function answerErrors(page, answers) {
  return Object.fromEntries(page.questions
    .map((q) => [`answers.${q.key}`, answerError(page, answers[q.key])])
    .filter(([, message]) => message));
}

/** The body, field for field as koott-b reads it. Anonymised use is not asked, so it is not sent. */
export function requestBody(page, form, requestKey) {
  const answers = page.options ? form.answers : page.questions.reduce((areas, q) => {
    const [area, n] = q.key.split('.').map(Number);
    (areas[area] ||= [])[n] = form.answers[q.key];
    return areas;
  }, []);
  return {
    request_key: requestKey,
    name: form.name.trim(),
    email: form.email.trim(),
    phone: form.phone.trim(),
    dob: form.dob,
    sex: form.sex,
    consent: { agreed: true, agreedAt: form.agreedAt },
    ...(page.askPartner ? { partner: form.partner } : {}),
    answers,
  };
}

const KEPT = 'Your responses are still on this page.';
/**
 * No answer, or one that cannot be read: it may have been stored. The same key makes a repeat
 * safe; a changed form gets a new key, and koott-b then keeps both, so the words say so.
 */
export const UNCLEAR = {
  notice: `We could not tell whether your responses reached us. They are still on this page: please check your connection and try again in a minute. If you send them again as they are, we will not receive them twice. If you change something first, we may receive both versions.`,
};
const REFUSED = { notice: `Something on this page did not work, so your responses were not sent. They are still on this page: please try again, or write to ${SUPPORT_EMAIL}.` };

/**
 * What koott-b's answer means: { done: message } | { errors } | { notice }, and `newKey` when the
 * next try needs a new request_key. `json` is null when the answer was not JSON.
 */
export function readOutcome(status, json) {
  const said = typeof json?.message === 'string' ? json.message.trim() : '';
  // A proxy's own page for a body that is too large is not JSON, but trying the same again cannot work.
  if (status === 413) return { notice: `${said || 'Your responses are too long to send. Please shorten the longest answers.'} ${KEPT}` };
  if (!said) return UNCLEAR;
  if (status === 200) return json.success === true ? { done: said } : UNCLEAR;
  if (status === 400 && json.errors && typeof json.errors === 'object') {
    const keys = Object.keys(json.errors);
    const errors = Object.fromEntries(keys.filter(stepOf).map((k) => [k, String(json.errors[k])]));
    const newKey = keys.includes('request_key');
    if (Object.keys(errors).length) return { errors, notice: said, newKey };
    return { ...(json.errors.answers ? { notice: `${json.errors.answers} ${KEPT}` } : REFUSED), newKey };
  }
  if (status === 409) return { notice: said, newKey: true };
  if (status === 503) return json.code === 'NOT_SAVED' ? { notice: said } : UNCLEAR;
  if (status === 429) return { notice: `${said} ${KEPT}` };
  if (status === 500) return { notice: `${said}. ${KEPT} Please try again in a minute.` };
  if (status >= 400 && status < 500) return { notice: `${said} ${KEPT}` };
  return UNCLEAR;
}
