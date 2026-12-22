// The three public assessments (story 5.1): POST /assessment-reports/:slug, answered as koott-b
// answers it (utils/assessments/submission.js there; the story's "API shapes for the site half").
// A finished form is kept by its request_key: the same one again is answered 200, other answers
// under the same key 409. A test turns one other answer on with a switch (state.switches):
//   assessmentAlreadySubmitted 409 · assessmentTooLarge 413 · assessmentRateLimited 429 ·
//   assessmentServerError 500 · assessmentNotSaved 503 · assessmentLostConnection (no answer) ·
//   assessmentNotJson (a proxy's 502 page)

export const RECEIVED = 'Your responses have been received. Your psychologist will go through them with you.';
export const NOT_SAVED = 'We could not save your responses just now. They are still on this page: please try again in a minute.';
export const ALREADY_SUBMITTED = 'Your earlier responses were already received. To send these as well, please submit again.';
export const TOO_LARGE = 'Your responses are too long to send. Please shorten the longest answers.';
export const RATE_LIMITED = 'Too many requests, please try again later.';

const KB = 1024;
const KINDS = {
  'big-five': { limit: 16 * KB, scale: [44, 1, 5] },
  'dass-21': { limit: 16 * KB, scale: [21, 0, 3] },
  'kalyana-raman': { limit: 512 * KB, partner: true },
};
const FIELDS = ['request_key', 'name', 'email', 'phone', 'dob', 'sex', 'consent', 'answers'];
const REQUEST_KEY = /^(?:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|[0-9a-f]{32})$/i;
const NOT_EMAIL = 'Please enter a valid email address so your psychologist can reach you about this assessment.';
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isPlain = (v) => !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/.test(v) && v.isWellFormed();

function line(given, max, empty, wrong, valid) {
  const text = typeof given === 'string' ? given : '';
  if (text.length > max) return `Please use at most ${max} characters.`;
  const v = text.trim();
  if (!v) return empty;
  return isPlain(v) && !/[\t\r\n\u2028\u2029]/.test(v) && valid(v) ? null : wrong;
}
function dobError(dob) {
  if (typeof dob !== 'string' || !dob) return 'Please enter your date of birth.';
  const day = new Date(/^\d{4}-\d{2}-\d{2}$/.test(dob) ? `${dob}T00:00:00Z` : NaN);
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== dob) return 'Please enter a valid date of birth.';
  if (dob > new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })) return 'Your date of birth cannot be in the future.';
  return dob < '1900-01-01' ? 'Please check your date of birth.' : null;
}
function consentOk(c) {
  return isObject(c) && Object.keys(c).every((k) => ['agreed', 'agreedAt', 'anonymisedUse'].includes(k)) && c.agreed === true
    && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$/.test(c.agreedAt) && [undefined, 'agree', 'decline'].includes(c.anonymisedUse);
}
function scaleErrors(given, [count, min, max]) {
  if (!isObject(given)) return { answers: 'Please answer every question.' };
  const keys = Array.from({ length: count }, (_, i) => String(i + 1));
  const errors = Object.keys(given).some((k) => !keys.includes(k)) ? { answers: 'These are not the questions of this assessment.' } : {};
  for (const k of keys) if (!Number.isInteger(given[k]) || given[k] < min || given[k] > max) errors[`answers.${k}`] = 'Please answer this question.';
  return errors;
}
function writtenError(v) {
  if (typeof v !== 'string') return 'Please answer this question.';
  if (v.length > 5000) return 'Please shorten this answer to 5000 characters.';
  if (!v.trim()) return 'Please answer this question.';
  if (!isPlain(v)) return 'This answer has characters we cannot store.';
  return v.split(/\r\n|\r|\n/).length > 100 ? 'Please shorten this answer to 100 lines.' : null;
}
function writtenErrors(given) {
  if (!Array.isArray(given) || given.length !== 10 || given.some((a) => !Array.isArray(a) || a.length !== 3)) return { answers: 'Please answer every question.' };
  return Object.fromEntries(given.flatMap((area, d) => area.map((v, q) => [`answers.${d}.${q}`, writtenError(v)])));
}

export function submissionErrors(slug, body) {
  const kind = KINDS[slug];
  if (!isObject(body)) return { form: 'Nothing readable was sent.' };
  const known = kind.partner ? [...FIELDS, 'partner'] : FIELDS;
  const phoneOk = (v) => { const n = v.replace(/\D/g, '').length; return /^[+\d(][\d\s().-]*$/.test(v) && n >= 10 && n <= 13; };
  const errors = {
    form: Object.keys(body).every((k) => known.includes(k)) ? null : 'This form sent something koott-b does not take.',
    request_key: REQUEST_KEY.test(body.request_key) ? null : 'The request key is missing or not valid.',
    name: line(body.name, 120, 'Please enter your name.', 'Please enter a valid name.', () => true),
    email: line(body.email, 120, NOT_EMAIL, NOT_EMAIL, (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)),
    phone: line(body.phone, 40, 'Please enter your mobile number.', 'Please enter a valid mobile number.', phoneOk),
    dob: dobError(body.dob),
    sex: ['Female', 'Male', 'Other', 'Prefer not to say'].includes(body.sex) ? null : 'Please select an option for sex.',
    partner: kind.partner && !['A', 'B'].includes(body.partner) ? 'Please choose Partner A or Partner B.' : null,
    consent: consentOk(body.consent) ? null : 'Please tick the box to confirm you have read the informed consent.',
    ...(kind.scale ? scaleErrors(body.answers, kind.scale) : writtenErrors(body.answers)),
  };
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
}

export function submitAssessment(ctx) {
  const { slug } = ctx.params;
  const refuse = (status, code, message, more) => ctx.raw(status, { success: false, message, code, ...more });
  if (!KINDS[slug]) return ctx.raw(404, { success: false, message: 'Not found' });
  const on = ctx.state.switches;
  if (on.assessmentLostConnection) return ctx.raw(0, null);
  if (on.assessmentNotJson) return ctx.raw(502, Buffer.from('<html><body>Bad gateway</body></html>'), { 'Content-Type': 'text/html' });
  if (on.assessmentRateLimited) return refuse(429, 'RATE_LIMITED', RATE_LIMITED);
  if (on.assessmentServerError) return refuse(500, 'INTERNAL_ERROR', 'Something went wrong');
  if (on.assessmentNotSaved) return refuse(503, 'NOT_SAVED', NOT_SAVED);
  if (on.assessmentAlreadySubmitted) return refuse(409, 'ALREADY_SUBMITTED', ALREADY_SUBMITTED);
  if (!/^application\/json\b/.test(ctx.headers?.['content-type'] ?? '')) return refuse(415, 'UNSUPPORTED_MEDIA_TYPE', 'Please send the form as JSON.');
  if (on.assessmentTooLarge || Buffer.byteLength(JSON.stringify(ctx.body ?? '')) > KINDS[slug].limit) return refuse(413, 'PAYLOAD_TOO_LARGE', TOO_LARGE);
  const errors = submissionErrors(slug, ctx.body);
  if (Object.keys(errors).length) return refuse(400, 'VALIDATION_FAILED', 'Please check your details and answers.', { errors });
  const { request_key: key, consent: _consent, ...same } = ctx.body;
  const stored = (ctx.state.assessmentReports ??= new Map());
  const now = JSON.stringify([slug, same]);
  if (stored.has(key) && stored.get(key) !== now) return refuse(409, 'ALREADY_SUBMITTED', ALREADY_SUBMITTED);
  stored.set(key, now);
  return ctx.raw(200, { success: true, message: RECEIVED, data: { received: true } });
}
