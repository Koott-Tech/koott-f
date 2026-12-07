'use client';

import { useMemo, useState } from 'react';
import { Textarea } from '@/components/board/base/textarea/textarea';
import { FormDrawer } from '@/components/admin/kit';
import { clientName, formatDate, formatTime, therapistName } from '../bookingFormat';
import { DateField, SummaryCard, UploadField } from './fields';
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

/**
 * Mark complete (was SessionCompletionModal with fieldsOptional, the admin
 * flavour): every text field is optional and the private notes need no
 * password. POST /admin/sessions/:id/complete through
 * actions.completeSession, which records the therapist's commission.
 */
export default function CompleteSessionForm({ isOpen, booking, onClose, actions }) {
  const [uploading, setUploading] = useState(false);
  const initialValues = useMemo(
    () => ({
      summary: '',
      report: '',
      client_opening_statement: '',
      message_to_operations: '',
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
    >
      {(form) => (
        <>
          <SummaryCard rows={[['Client', clientName(booking)], ['Therapist', therapistName(booking)]]} />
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
          <Textarea
            label="Client opening statement"
            placeholder="The client’s opening statement or description of the issue"
            rows={3}
            {...form.field('client_opening_statement')}
          />
          <Textarea
            label="Message to Operations"
            placeholder="About the booking, payments or scheduling"
            rows={3}
            {...form.field('message_to_operations')}
          />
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
          <DateField
            label="Completed on"
            isRequired
            value={form.values.completion_date}
            onChange={(d) => form.setValue('completion_date', d)}
            error={form.errors.completion_date}
          />
        </>
      )}
    </FormDrawer>
  );
}
