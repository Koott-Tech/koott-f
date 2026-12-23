'use client';

import { useMemo, useState } from 'react';
import { Textarea } from '@/components/board/base/textarea/textarea';
import { Input } from '@/components/board/base/input/input';
import { FieldErrorText, FormDrawer } from '@/components/admin/kit';
import {
  CLIENT_STATUSES, EMPTY_ANSWERS, INTAKE_QUESTIONS, OPERATIONS_LABEL, OPERATIONS_PLACEHOLDER, PERSON_QUESTIONS,
  STATUS_LABEL, isCoupleSession, peopleAsked,
} from '@/lib/sessionCompletionAnswers';
import { clientName, formatDate, formatTime, therapistName } from '../bookingFormat';
import { DateField, FormSection, SelectField, SummaryCard, UploadField } from './fields';
import { isoDay } from './formUtils';

/**
 * The text the old completion form sent as `report`: the message to other
 * therapists, then the message to Operations, the client's opening
 * statement and the attachments, each under its own heading (the drawer's
 * "Message to Operations" section reads these headings back).
 */
export function buildCompletionReport(values) {
  const attachments = values.attachments || [];
  return [
    (values.report || '').trim(),
    values.message_to_operations?.trim() ? `\n\n--- Message to Operations ---\n${values.message_to_operations.trim()}` : '',
    values.client_opening_statement?.trim()
      ? `\n\n--- Client Opening Statement ---\n${values.client_opening_statement.trim()}`
      : '',
    attachments.length
      ? `\n\n--- Operation Attachments ---\n${attachments.map((att) => `- [${att.filename}]: ${att.url}`).join('\n')}`
      : '',
  ]
    .filter(Boolean)
    .join('');
}

/** Every question here may stay unanswered, so a choice picked by mistake can be taken back. */
const NO_ANSWER = 'no-answer';

function ChoiceQuestion({ form, field, label, options, placeholder = 'Select one' }) {
  const value = form.values[field];
  return (
    <div data-field={field}>
      <SelectField
        label={label}
        placeholder={placeholder}
        options={[...options.map((o) => ({ value: o, label: o })), ...(value ? [{ value: NO_ANSWER, label: 'No answer' }] : [])]}
        value={value}
        onChange={(v) => form.setValue(field, v === NO_ANSWER ? '' : v)}
        error={form.errors[field]}
      />
    </div>
  );
}

/** autoComplete off: another client's answer must not come up as the browser's suggestion. */
function TextQuestion({ form, field, ...props }) {
  return (
    <div>
      <Textarea rows={3} autoComplete="off" {...props} {...form.field(field)} />
      <FieldErrorText name={field} form={form} />
    </div>
  );
}

/** The questions the therapist is asked (story 5.2), in the same words and order; here none is required. */
function SessionQuestions({ form, couple }) {
  return (
    <>
      <ChoiceQuestion form={form} field="client_status" label={STATUS_LABEL} options={CLIENT_STATUSES} />
      <FormSection title={couple ? 'Both Clients' : 'Client Details'}>
        {peopleAsked(couple).map(({ prefix, heading }) => (
          <div key={prefix} role={heading ? 'group' : undefined} aria-label={heading ?? undefined} className="flex flex-col gap-3">
            {heading ? <p className="text-caption-1-medium text-text-secondary">{heading}</p> : null}
            <div className="grid grid-cols-2 items-start gap-3">
              {PERSON_QUESTIONS.map(({ name, label, options, placeholder }) => {
                const field = `${prefix}_${name}`;
                return options ? (
                  <ChoiceQuestion key={field} form={form} field={field} label={label} options={options} placeholder={placeholder} />
                ) : (
                  <Input key={field} label={label} placeholder={placeholder} autoComplete="off" className="col-span-2" {...form.field(field)} />
                );
              })}
            </div>
          </div>
        ))}
      </FormSection>
      <FormSection title="Intake">
        {INTAKE_QUESTIONS.map(({ n, field, label, options }) => {
          const Question = options ? ChoiceQuestion : TextQuestion;
          return <Question key={field} form={form} field={field} label={`${n}. ${label}`} options={options} />;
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
 * Each booking gets its own form: text typed, or a file still uploading, for
 * one client can't end up in the form opened for the next.
 */
export default function CompleteSessionForm(props) {
  return <CompleteForm key={props.booking?.id ?? 'none'} {...props} />;
}

function CompleteForm({ isOpen, booking, onClose, actions }) {
  const [uploading, setUploading] = useState(false);
  const couple = isCoupleSession(booking);
  const initialValues = useMemo(
    () => ({
      ...EMPTY_ANSWERS,
      summary: '',
      report: '',
      attachments: [],
      summary_notes: '',
      completion_date: isoDay(booking?.scheduled_date),
    }),
    [booking?.scheduled_date],
  );

  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Mark complete"
      description={booking ? `${clientName(booking) || 'Session'} · ${formatDate(booking.scheduled_date)} at ${formatTime(booking.scheduled_time)}` : undefined}
      initialValues={initialValues}
      validate={(v) => ({ completion_date: v.completion_date ? null : 'Pick the date the session took place.' })}
      onSubmit={(values) => actions.completeSession(booking, { ...values, report: buildCompletionReport(values) })}
      submitLabel="Complete session"
      pendingLabel="Completing…"
      isSubmitDisabled={uploading}
      submitDisabledLabel="Uploading…"
      focusFirstError
    >
      {(form) => (
        <>
          <SummaryCard rows={[['Client', clientName(booking)], ['Therapist', therapistName(booking)]]} />
          <SessionQuestions form={form} couple={couple} />
          <Textarea
            label="Visible to client"
            hint="Sent to the client on WhatsApp."
            placeholder="A warm summary the client will receive"
            rows={3}
            {...form.field('summary')}
          />
          <Textarea
            label="Message to other therapists"
            placeholder="Observations and clinical notes for other therapists"
            rows={3}
            {...form.field('report')}
          />
          <TextQuestion form={form} field="message_to_operations" label={OPERATIONS_LABEL} placeholder={OPERATIONS_PLACEHOLDER} />
          <UploadField
            label="Attachments for Operations"
            bucket="session-attachments"
            buttonLabel="Attach file"
            multiple
            value={form.values.attachments}
            onChange={(list) => form.setValue('attachments', list)}
            onUploadingChange={setUploading}
          />
          <Textarea
            label="Therapist notes (private)"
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
      )}
    </FormDrawer>
  );
}
