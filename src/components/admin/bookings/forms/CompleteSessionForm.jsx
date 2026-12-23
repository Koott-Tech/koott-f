'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { Textarea } from '@/components/board/base/textarea/textarea';
import { Input } from '@/components/board/base/input/input';
import { FieldErrorText, FormDrawer } from '@/components/admin/kit';
import { PageSpinner } from '@/components/admin/kit/pageUi';
import {
  CLIENT_STATUSES, EMPTY_ANSWERS, INTAKE_QUESTIONS, OPERATIONS_LABEL, OPERATIONS_PLACEHOLDER, PERSON_QUESTIONS,
  STATUS_LABEL, isCoupleSession, peopleAsked, savedCompletion, savedHint, shownAs, withStoredChoice,
} from '@/lib/sessionCompletionAnswers';
import { saveTries } from '@/lib/completionFailure';
import { loadBooking } from '../BookingDrawer';
import { clientName, formatDate, formatTime, therapistName } from '../bookingFormat';
import { DateField, FormSection, Notice, SelectField, SummaryCard, UploadField } from './fields';
import { isoDay } from './formUtils';

/** Every question here may stay unanswered, so a choice picked by mistake can be taken back. */
const NO_ANSWER = 'no-answer';

/** A stored value that is no choice here (the client's own sign-up has more) is shown and stays one: hidden, it would be replaced unseen. */
function ChoiceQuestion({ form, field, label, options: choices, about, stored, placeholder = 'Select one' }) {
  const value = form.values[field];
  const options = withStoredChoice(choices, stored);
  return (
    <div data-field={field}>
      <SelectField
        label={label}
        placeholder={placeholder}
        options={[...options.map((o) => ({ value: o, label: o })), ...(value ? [{ value: NO_ANSWER, label: 'No answer' }] : [])]}
        value={value}
        onChange={(v) => form.setValue(field, v === NO_ANSWER ? '' : v)}
        error={form.errors[field]}
        hint={about?.hint}
      />
    </div>
  );
}

/** autoComplete off: another client's answer must not come up as the browser's suggestion. */
function TextQuestion({ form, field, about, ...props }) {
  return (
    <div>
      <Textarea rows={3} autoComplete="off" {...about} {...props} {...form.field(field)} />
      <FieldErrorText name={field} form={form} />
    </div>
  );
}

/** The questions the therapist is asked (story 5.2), in the same words and order; here none is required. */
function SessionQuestions({ form, couple, aboutSaved, filled }) {
  const storedIn = (field) => (field in filled ? shownAs(field, filled[field]) : undefined);
  return (
    <>
      <ChoiceQuestion form={form} field="client_status" label={STATUS_LABEL} options={CLIENT_STATUSES} about={aboutSaved('client_status')} stored={storedIn('client_status')} />
      <FormSection title={couple ? 'Both Clients' : 'Client Details'}>
        {peopleAsked(couple).map(({ prefix, heading }) => (
          <div key={prefix} role={heading ? 'group' : undefined} aria-label={heading ?? undefined} className="flex flex-col gap-3">
            {heading ? <p className="text-caption-1-medium text-text-secondary">{heading}</p> : null}
            <div className="grid grid-cols-2 items-start gap-3">
              {PERSON_QUESTIONS.map(({ name, label, options, placeholder }) => {
                const field = `${prefix}_${name}`;
                return options ? (
                  <ChoiceQuestion key={field} form={form} field={field} label={label} options={options} placeholder={placeholder} about={aboutSaved(field)} stored={storedIn(field)} />
                ) : (
                  <Input key={field} label={label} placeholder={placeholder} autoComplete="off" className="col-span-2" {...aboutSaved(field)} {...form.field(field)} />
                );
              })}
            </div>
          </div>
        ))}
      </FormSection>
      <FormSection title="Intake">
        {INTAKE_QUESTIONS.map(({ n, field, label, options }) => {
          const asked = { form, field, label: `${n}. ${label}`, about: aboutSaved(field) };
          return options ? <ChoiceQuestion key={field} {...asked} options={options} stored={storedIn(field)} /> : <TextQuestion key={field} {...asked} />;
        })}
      </FormSection>
    </>
  );
}

/**
 * Mark complete (was SessionCompletionModal with fieldsOptional, the admin
 * flavour): every text field is optional and the private notes need no
 * password. POST /admin/sessions/:id/complete through
 * actions.completeSession, which records the therapist's commission.
 *
 * Each booking, and each opening, gets its own form: text typed, or a file
 * still uploading, for one client can't end up in the form opened for the next.
 *
 * A session that was completed before and undone still has its texts (story
 * 5.2). The form reads the session anew when it opens (the list row and the
 * drawer's copy may be older) and is filled in with them, so that none is
 * replaced unseen: until then it shows no boxes, and if that fails it says so.
 * What was filled in and left alone is not sent (staffCompletion).
 */
export default function CompleteSessionForm(props) {
  const isOpen = Boolean(props.isOpen);
  const [opened, setOpened] = useState({ isOpen, times: 0 });
  if (opened.isOpen !== isOpen) setOpened({ isOpen, times: opened.times + (isOpen ? 1 : 0) });
  return <CompleteForm key={`${props.booking?.id ?? 'none'} ${opened.times}`} {...props} />;
}

const NOTHING_SAVED = { filled: {}, files: [] };
const NOT_LOADED = 'We couldn’t load this session’s saved texts, so none are shown. If it was completed before, close this form and open it again first: saving now could replace or erase them.';
const ANSWERS_MISSING = 'We couldn’t read this session’s earlier answers, so they are not filled in. What is saved stays if you leave a box empty.';
const PRIVATE_NOTES_SAVED = 'Private notes are already saved for this session. What you write here is added below them.';

function CompleteForm({ isOpen, booking, onClose, actions }) {
  const [uploading, setUploading] = useState(false);
  const couple = isCoupleSession(booking);

  const id = booking?.id;
  const [saved, setSaved] = useState(null); // null while the session is read
  useEffect(() => {
    if (!isOpen || !id) return undefined;
    let live = true;
    loadBooking(id, true)
      .then((session) => {
        if (String(session.id) !== String(id)) throw new Error('The answer is for another session');
        if (live) setSaved(savedCompletion(session, { couple }));
      })
      .catch(() => live && setSaved({ ...NOTHING_SAVED, failed: true }));
    return () => {
      live = false;
    };
  }, [isOpen, id, couple]);
  const { filled, files, failed, answersMissing, privateNotes } = saved ?? NOTHING_SAVED;
  const hintId = useId();
  const [tries] = useState(saveTries);
  const submit = async (values) => {
    try {
      return await actions.completeSession(booking, { ...values, saved });
    } catch (error) {
      const said = tries.read(error);
      throw said.saved ? Object.assign(new Error(said.text), { saved: true }) : error;
    }
  };
  const initialValues = useMemo(
    () => ({
      ...EMPTY_ANSWERS,
      summary: '',
      report: '',
      attachments: [],
      summary_notes: '',
      completion_date: isoDay(booking?.scheduled_date),
      ...Object.fromEntries(Object.entries(filled).map(([field, v]) => [field, shownAs(field, v)])),
    }),
    [booking?.scheduled_date, filled],
  );

  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Mark complete"
      description={booking ? `${clientName(booking) || 'Session'} · ${formatDate(booking.scheduled_date)} at ${formatTime(booking.scheduled_time)}` : undefined}
      initialValues={initialValues}
      validate={(v) => ({ completion_date: v.completion_date ? null : 'Pick the date the session took place.' })}
      onSubmit={submit}
      submitLabel="Complete session"
      pendingLabel="Completing…"
      isSubmitDisabled={uploading || !saved}
      submitDisabledLabel={saved ? 'Uploading…' : 'Loading…'}
      focusFirstError
      submitOnEnter={false}
    >
      {(form) => {
        const summary = <SummaryCard rows={[['Client', clientName(booking)], ['Therapist', therapistName(booking)]]} />;
        if (!saved) return <>{summary}<PageSpinner label="Loading session" className="py-10" /></>;
        const hintOf = (field) => savedHint(field, form.values[field], { filled });
        // Tied to its box here: BoardUI ties only a hint that was there from the start.
        const aboutSaved = (field) => {
          const text = hintOf(field);
          const id = `${hintId}-${field}`;
          return text ? { hint: <span id={id}>{text}</span>, 'aria-describedby': id } : undefined;
        };
        return (
          <>
            {summary}
            {failed || answersMissing ? <Notice>{failed ? NOT_LOADED : ANSWERS_MISSING}</Notice> : null}
            <SessionQuestions form={form} couple={couple} aboutSaved={aboutSaved} filled={filled} />
            <Textarea
              label="Visible to client"
              hint={hintOf('summary') || 'Sent to the client on WhatsApp.'}
              placeholder="A warm summary the client will receive"
              rows={3}
              {...form.field('summary')}
            />
            <Textarea
              label="Message to other therapists"
              {...aboutSaved('report')}
              placeholder="Observations and clinical notes for other therapists"
              rows={3}
              {...form.field('report')}
            />
            <TextQuestion form={form} field="message_to_operations" label={OPERATIONS_LABEL} placeholder={OPERATIONS_PLACEHOLDER} about={aboutSaved('message_to_operations')} />
            <UploadField
              label="Attachments for Operations"
              bucket="session-attachments"
              buttonLabel="Attach file"
              multiple
              saved={files}
              value={form.values.attachments}
              onChange={(list) => form.setValue('attachments', list)}
              onUploadingChange={setUploading}
            />
            <Textarea
              label="Therapist notes (private)"
              hint={privateNotes ? PRIVATE_NOTES_SAVED : undefined}
              placeholder="Private clinical observations"
              rows={4}
              {...form.field('summary_notes')}
            />
            <div data-field="completion_date">
              <DateField
                label="Completed on"
                isRequired
                value={form.values.completion_date}
                onChange={(d) => form.setValue('completion_date', d)}
                error={form.errors.completion_date}
              />
            </div>
          </>
        );
      }}
    </FormDrawer>
  );
}
