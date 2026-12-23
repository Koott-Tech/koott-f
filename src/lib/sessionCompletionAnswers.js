/**
 * The questions a completed session is asked (story 5.2), in both completion forms: the
 * therapist's window (components/staff/SessionCompletionModal) and the admin's drawer
 * (components/admin/bookings/forms/CompleteSessionForm). Words, choices, order and which
 * answers a therapist must give are production's (koott-frontend SessionCompletionModal).
 * The answers go to the therapist's sheet, so a choice is sent exactly as it is written here.
 *
 *   isCoupleSession(session)        two people came, so the partner's details are asked too
 *   missingAnswers(values, opts)    { field: message } for the therapist's required answers,
 *                                   in the order of the form
 *   completionAnswers(values, opts) what is sent: known fields only, none empty; trimmed, but
 *                                   one that was filled in and left alone goes as it came
 *   completionTexts(values, opts)   summary, report and summary_notes, by the same rules
 *   prefillAnswers(data, opts)      GET …/completion-prefill → the values it can fill in, as
 *                                   they are stored
 *   savedCompletion(session)        what a session's own record has, for the admin's form
 *   staffCompletion(values, opts)   what the admin's form sends: only what was changed in it
 *   savedFiles(data)                the files this session already has
 *   savedHint(field, …)             the line beside a box about its stored text
 *   shownAs(field, stored)          what the form shows for a stored value
 *   prefillNote(...)                what the form says about it
 *   prefilledDetails(data, opts)    the details as the pre-fill gave them, sent along as `prefilled`
 *   unchangedAnswers(values, …)     this session's own answers that were left alone, sent as `unchanged`
 *   detailsKeptNote(names, opts)    the sentence for the completion's `details_kept`
 *   withStoredChoice(options, v)    the choices, plus a stored value that is not one of them
 */

import { buildReport, readReport } from './sessionReport';

export const CLIENT_STATUSES = ['New', 'Follow up', 'Resumed after a pause'];
export const CONCERN_DURATIONS = ['Less than 3 months', '3-6 months', '6-12 months', '1+ year'];
export const AWARENESS_LEVELS = ['Very aware', 'Somewhat aware', 'Not much aware'];
export const TRIED_BEFORE = ['Yes', 'No'];
export const AGE_GROUPS = ['Under 18', '18-24', '25-34', '35-44', '45-54', '55-64', '65+'];
export const GENDERS = ['Male', 'Female'];

/** The client's status: the one question no one has to answer. */
export const STATUS_LABEL = 'Client';
export const OPERATIONS_LABEL = 'To Operation';
export const OPERATIONS_PLACEHOLDER = 'Anything the team should action — follow-up call, booking, payment…';

/**
 * The intake questions with the numbers of the therapists' own list. 4 (Session Type) is
 * not asked: it is set at booking.
 */
export const INTAKE_QUESTIONS = [
  { n: 5, field: 'condition', label: 'Main Concern' },
  { n: 6, field: 'concern_duration', label: 'How long has the client been experiencing this concern?', options: CONCERN_DURATIONS },
  { n: 7, field: 'therapy_trigger', label: 'What made them seek therapy at this point?' },
  { n: 8, field: 'therapy_awareness', label: 'How aware were they about therapy before starting?', options: AWARENESS_LEVELS },
  { n: 9, field: 'tried_therapy_before', label: 'Have they tried therapy before?', options: TRIED_BEFORE },
  { n: 10, field: 'therapy_hesitation', label: 'What is one common thought, fear, or hesitation they had about seeking therapy?' },
  { n: 11, field: 'client_opening_statement', label: 'Opening Statement' },
];

/** The details asked for a person; the field is `client_…` or `partner_…`. */
export const PERSON_QUESTIONS = [
  { name: 'age_group', label: 'Age Group', options: AGE_GROUPS, placeholder: 'Select age group' },
  { name: 'sex', label: 'Gender', options: GENDERS, placeholder: 'Select gender' },
  { name: 'location', label: 'Location', placeholder: 'City, state or country' },
];

/** The people whose details are asked: the client, and in a couple session the partner. */
export const peopleAsked = (couple) => (couple
  ? [{ prefix: 'client', heading: 'Person 1' }, { prefix: 'partner', heading: 'Person 2' }]
  : [{ prefix: 'client', heading: null }]);

const INTAKE_FIELDS = INTAKE_QUESTIONS.map((q) => q.field);
const detailFields = (couple) => peopleAsked(couple).flatMap(({ prefix }) => PERSON_QUESTIONS.map((q) => `${prefix}_${q.name}`));

/** Every answer, unanswered. */
export const EMPTY_ANSWERS = Object.freeze(Object.fromEntries(
  ['client_status', ...detailFields(true), ...INTAKE_FIELDS, 'message_to_operations'].map((f) => [f, '']),
));

const textOf = (v) => (v === null || v === undefined ? '' : String(v).trim());

/** "couple", a couple package, or an old booking's "Cpl x 3". */
export const isCoupleSession = (session) => [
  session?.session_type, session?.type, session?.package?.package_type, session?.wix_payload?.bookingType,
].some((t) => /couple|cpl/i.test(String(t || '')));

export function missingAnswers(values, { couple = false } = {}) {
  const missing = {};
  const need = (field, message) => { if (!textOf(values?.[field])) missing[field] = message; };
  for (const field of detailFields(couple)) need(field, 'Required');
  for (const { field, options } of INTAKE_QUESTIONS) need(field, options ? 'Pick one' : 'Required');
  need('message_to_operations', 'Required');
  return missing;
}

const CHOICES = Object.fromEntries([
  ...INTAKE_QUESTIONS.filter((q) => q.options).map((q) => [q.field, q.options]),
  ...['client', 'partner'].flatMap((p) => PERSON_QUESTIONS.filter((q) => q.options).map((q) => [`${p}_${q.name}`, q.options])),
]);

/** A stored value as the form shows it: a choice in the form's spelling where only the case differs ("female"), a text as it is. */
export function shownAs(field, stored) {
  const text = String(stored);
  return CHOICES[field]?.find((o) => o.toLowerCase() === text.trim().toLowerCase()) ?? text;
}

/**
 * What is sent for a field. A value of `filled` that was left alone goes back exactly as it
 * came, not in the form's spelling: tidied, it would look like a change to koott-b.
 */
const sentAs = (field, value, filled) => (
  field in filled && value === shownAs(field, filled[field]) ? filled[field] : textOf(value)
);

/**
 * An empty answer is left out: sent as '' it could blank one that is already stored.
 * `filled`: the stored values the form was filled in with.
 */
export function completionAnswers(values, { couple = false, filled = {} } = {}) {
  const out = {};
  for (const field of ['client_status', ...detailFields(couple), ...INTAKE_FIELDS, 'message_to_operations']) {
    const answer = sentAs(field, values?.[field], filled);
    if (answer) out[field] = answer;
  }
  return out;
}

/**
 * The texts of a completion. `values.report` is the message to other therapists; the report
 * that is sent joins it with the parts for the team (lib/sessionReport).
 */
export function completionTexts(values, { filled = {} } = {}) {
  const text = (field) => sentAs(field, values?.[field], filled);
  const out = {
    summary: text('summary'),
    report: buildReport({
      message_to_therapists: text('report'),
      message_to_operations: text('message_to_operations'),
      client_opening_statement: text('client_opening_statement'),
      attachments: values?.attachments,
    }),
    summary_notes: text('summary_notes'),
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v));
}

/**
 * The values the pre-fill can put in the form, as they are stored. A session that was
 * completed before and undone brings its `own` answers, summary and messages, and then the
 * previous session is not used for anything. Otherwise the summary and the messages stay
 * empty, as they are about this session. Never the private notes. Throws on an answer without
 * data (an old API, a half answer) or that does not name `sessionId` as its session, so that
 * it counts as not loaded and not as "nothing stored". (previous.session_id is the earlier
 * session.)
 */
export function prefillAnswers(data, { couple = false, sessionId } = {}) {
  if (!data || typeof data !== 'object' || !('client' in data) || !('previous' in data)) throw new Error('No pre-fill in the answer');
  const { client, previous, own, session_id: answeredFor } = data;
  if (!answeredFor || String(answeredFor) !== String(sessionId)) throw new Error('The pre-fill is not for this session');
  const answers = {};
  const put = (field, value) => { if (textOf(value)) answers[field] = value; };
  // client_sex ← client.sex; partner_sex ← client.partner_sex
  for (const field of detailFields(couple)) put(field, client?.[field.replace(/^client_/, '')]);
  if (own) {
    put('client_status', own.client_status);
    put('summary', own.summary);
    put('report', own.message_to_therapists);
    put('message_to_operations', own.message_to_operations);
    for (const field of INTAKE_FIELDS) put(field, own.intake?.[field]);
  } else if (previous) {
    answers.client_status = 'Follow up';
    for (const field of INTAKE_FIELDS) put(field, previous.intake?.[field]);
  }
  return answers;
}

const CLIENT_DETAILS = ['sex', 'pronouns', 'age', 'age_group', 'location', 'partner_sex', 'partner_age_group', 'partner_location'];
/** location → client_location; partner_location stays. */
const sentName = (name) => (name.startsWith('partner_') ? name : `client_${name}`);

/**
 * A session's own record (GET /admin/sessions/:id) → what the admin's form is filled in with;
 * it has no pre-fill.
 *   filled          the stored values: this session's own, and the client's details
 *   details         the client's details as they came, empty ones too, by the names they are sent under
 *   files           the files it already has
 *   report          the whole report as it is stored
 *   answersMissing  the record has no field for any answer or detail: an API from before story
 *                   5.2, which is not the same as nothing stored
 *   privateNotes    private notes are stored; undefined when the record does not say
 *   keepsLeftOut    a completion keeps what is not sent. An API from before story 5.2 blanks
 *                   the summary and the report instead. Told by `has_private_notes`, which
 *                   came with the new completion and is no column that could be there earlier.
 */
export function savedCompletion(session, { couple = false } = {}) {
  const client = session.client ?? {};
  const { attachments, client_opening_statement, ...messages } = readReport(session.report);
  const data = {
    session_id: session.id,
    client,
    previous: null,
    own: {
      client_status: session.client_status,
      summary: session.summary || session.session_summary, // the therapist's route stores the second
      message_to_therapists: messages.message_to_therapists,
      message_to_operations: session.to_operation || messages.message_to_operations,
      attachments,
      intake: { ...session, client_opening_statement: session.client_opening_statement || client_opening_statement },
    },
  };
  return {
    filled: prefillAnswers(data, { couple, sessionId: session.id }),
    details: Object.fromEntries(CLIENT_DETAILS.filter((name) => name in client).map((name) => [sentName(name), client[name]])),
    files: attachments,
    report: session.report,
    answersMissing: !['client_status', 'to_operation', ...INTAKE_FIELDS].some((f) => f in session) && !CLIENT_DETAILS.some((f) => f in client),
    privateNotes: session.has_private_notes,
    keepsLeftOut: typeof session.has_private_notes === 'boolean',
  };
}

const TEXT_FIELDS = ['summary', 'report', 'message_to_operations', 'client_opening_statement'];

/**
 * What the admin's form sends. A value that was filled in and left alone is left out: koott-b
 * keeps what it has, so a newer one, saved by someone else while the form was open, stays.
 * Beside a detail of the client that was changed goes the one the form was opened with, in
 * `prefilled`: koott-b replaces the stored one only while it still equals it.
 * An API that blanks what is left out (not `keepsLeftOut`) gets the stored texts and files back.
 */
export function staffCompletion(values, { couple = false, saved = {} } = {}) {
  const { filled = {}, details = {}, files = [], report, keepsLeftOut = true } = saved;
  const changed = Object.fromEntries(Object.entries(values).map(([f, v]) => [f, f in filled && v === shownAs(f, filled[f]) ? '' : v]));
  const answers = completionAnswers(changed, { couple });
  if (keepsLeftOut) {
    const before = Object.keys(details).filter((f) => f in answers);
    return {
      ...completionTexts(changed),
      ...answers,
      ...(before.length && { prefilled: Object.fromEntries(before.map((f) => [f, details[f]])) }),
    };
  }

  const kept = Object.fromEntries(TEXT_FIELDS.filter((f) => !textOf(changed[f])).map((f) => [f, filled[f]]));
  const texts = completionTexts({ ...changed, ...kept, attachments: [...files, ...(values.attachments || [])] }, { filled });
  const reportChanged = values.attachments?.length || TEXT_FIELDS.some((f) => f !== 'summary' && textOf(changed[f]));
  return { ...texts, ...(!reportChanged && report && { report }), ...answers };
}

/** The files stored with this session. koott-b keeps them and only adds new ones, so they are not sent again. */
export const savedFiles = (data) => (Array.isArray(data?.own?.attachments) ? data.own.attachments : []);

/** Private notes are stored for this session; the pre-fill never holds their text. */
export const privateNotesSaved = (data) => [data, data?.own].some((d) => d?.has_private_notes === true);

/** What this session itself has stored: a text typed over one of these replaces it. */
const OWN_FIELDS = ['client_status', 'summary', 'report', 'message_to_operations', ...INTAKE_FIELDS];
export const ownAnswers = (data, answers) => (data?.own ? Object.fromEntries(OWN_FIELDS.filter((f) => f in answers).map((f) => [f, answers[f]])) : {});

/**
 * The names of this session's own stored answers that go back untouched, as `unchanged`: koott-b
 * keeps what it has for them, so a correction made elsewhere while the form was open stays. The
 * values go along all the same, for its check of the required answers. The box `report` is the
 * report's part `message_to_therapists`.
 */
export const unchangedAnswers = (values, { own = {}, filled = {} } = {}) => OWN_FIELDS
  .filter((f) => f in own && f in filled && textOf(values[f]) && values[f] === shownAs(f, filled[f]))
  .map((f) => (f === 'report' ? 'message_to_therapists' : f));

/**
 * The line beside a box about its stored text, or ''. koott-b never blanks a text, so an
 * emptied box must not look as if it did; and a stored text that came after something was
 * typed is shown, so that nobody replaces it unseen.
 *   filled   what the form was filled in with
 *   unseen   stored values that were not filled in, because the field had been typed in
 *   required the field can't be sent empty, so nothing is said about emptying it
 */
export function savedHint(field, value, { filled = {}, unseen = {}, required = false } = {}) {
  if (field in unseen) return `Already saved for this session: “${shownAs(field, unseen[field])}”. What you write here replaces it.`;
  return !required && field in filled && !textOf(value) ? 'Left empty, the saved text stays.' : '';
}

/**
 * The client's and partner's details exactly as the pre-fill gave them, under the names a
 * completion sends them by; none that is empty, never an intake answer. koott-b replaces a
 * stored detail only while it still equals this one. So a detail the therapist had already
 * `typed` is left out: what was stored for it never stood in the form, and koott-b keeps it
 * and says so.
 */
export function prefilledDetails(data, { typed = new Set() } = {}) {
  const given = data?.client ?? {};
  return Object.fromEntries(
    CLIENT_DETAILS
      .filter((name) => textOf(given[name]))
      .map((name) => [sentName(name), given[name]])
      .filter(([field]) => !typed.has(field)),
  );
}

/**
 * After a completion: the details (`details_kept`, names only) that were sent but not saved
 * because the stored one stayed. One sentence with the form's own labels, or ''. A detail
 * that was filled in and left alone can be among them, so it does not say "you entered".
 */
export function detailsKeptNote(kept, { couple = false } = {}) {
  if (!Array.isArray(kept)) return '';
  const labels = peopleAsked(couple).flatMap(({ prefix, heading }) => PERSON_QUESTIONS
    .filter((q) => kept.includes(`${prefix}_${q.name}`))
    .map((q) => (heading ? `${q.label} (${heading})` : q.label)));
  if (!labels.length) return '';
  const named = labels.length > 1 ? `${labels.slice(0, -1).join(', ')} and ${labels.at(-1)}` : labels[0];
  return `The client record kept the ${named} it already had, not the ${labels.length > 1 ? 'ones' : 'one'} in the form.`;
}

/** "4 Jan 2027", the day in India (a completion's time is stored in UTC); '' when unreadable. */
function dayInIndia(value) {
  const d = value ? new Date(value) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
}

export const PREFILL_LOADING = 'Fetching client details…';
export const PREFILL_FAILED = 'We couldn’t load this client’s details, earlier answers and any texts already saved for this session, so nothing was filled in. Please fill them in yourself; anything you have typed is kept, and a new text replaces a saved one.';

/**
 * What the form says once the pre-fill is in: only what it really filled in.
 *   data     the pre-fill's data
 *   answers  prefillAnswers(data)
 *   typed    fields the therapist had already answered, which are kept
 * Returns { tone: 'filled' | 'empty', text }, or null when there is nothing to say.
 */
export function prefillNote({ data, answers, typed = new Set(), couple = false }) {
  const { previous, own } = data;
  const group = (fields) => {
    const filled = fields.filter((f) => answers[f] && !typed.has(f));
    return { any: filled.length > 0, all: fields.every((f) => answers[f] || typed.has(f)) };
  };
  const details = group(detailFields(couple));
  const intake = group(INTAKE_FIELDS);
  const intakeStored = INTAKE_FIELDS.some((f) => answers[f]);
  const stored = intakeStored || detailFields(couple).some((f) => answers[f]);

  if (own) {
    const rest = details.all && intake.all ? '' : ' Please fill in the rest.';
    if (group(OWN_FIELDS).any || savedFiles(data).length) {
      return { tone: 'filled', text: `This session was completed before — what was saved then is filled in. Check it and edit anything that has changed.${rest}` };
    }
    if (OWN_FIELDS.some((f) => answers[f])) {
      return { tone: 'filled', text: `This session was completed before. What you had already typed is kept; the text saved then is shown beside it.${rest}` };
    }
    return { tone: 'empty', text: `This session was completed before, but no answers were saved then.${details.any ? ' Client details are filled in from the client record.' : ''}${rest}` };
  }
  if (!previous) {
    if (!details.any) return null;
    return { tone: 'filled', text: `${details.all ? 'Client' : 'Some client'} details are filled in from the client record. Check them, and fill in the rest.` };
  }
  if (!stored) {
    return {
      tone: 'empty',
      text: 'Follow-up client — no details were saved in earlier sessions, so there is nothing to fill in yet. Please fill them in this time; they will be filled in automatically from the next session.',
    };
  }
  if (!details.any && !intake.any) return { tone: 'filled', text: 'Follow-up session — what you had already typed is kept, and nothing else was filled in.' };

  const what = [
    details.any && `${details.all ? '' : 'some '}client details`,
    intake.any && `${intake.all ? '' : 'some '}intake answers`,
  ].filter(Boolean).join(' and ');
  const day = dayInIndia(previous.date);
  const from = intake.any ? `your last session${day ? ` on ${day}` : ''}` : 'the client record';
  let rest = '';
  if (!intakeStored) rest = ' The intake answers were not saved in earlier sessions, so please fill them in this time.';
  else if (!details.all || !intake.all) rest = ' Please fill in the rest.';
  return { tone: 'filled', text: `Follow-up session — ${what} are filled in from ${from}. Check them and edit anything that has changed.${rest}` };
}

/** A stored value the choices do not have ("Prefer not to say") stays visible and selected. */
export const withStoredChoice = (options, value) => (!value || options.includes(value) ? options : [...options, value]);
