'use client';

import { useMemo } from 'react';
import { RiCheckboxCircleLine, RiCloseCircleLine } from '@remixicon/react';
import { Input } from '@/components/board/base/input/input';
import { Textarea } from '@/components/board/base/textarea/textarea';
import { DetailDrawer, FormDrawer } from '@/components/admin/kit';
import { Hint } from '@/components/admin/bookings/forms/fields';
import { PeoplePicker } from '@/components/admin/leads/LeadForms';
import { safetyApi } from '@/lib/api/staff';
import { alertActions, alertTitle, closeBody, formatWhen, leadBody, leadValues, statusOf, validateClose, validateLead } from './safetyData';

const none = (text = 'Not given') => <span className="text-text-tertiary">{text}</span>;

/**
 * AlertDrawer: one safety alert (`?alert=<id>`): what was raised, how to
 * reach the person now, the client reference, when it was acknowledged and
 * the closing note. Acknowledge (open alerts) and Close alert are the
 * actions, for people who can act (canAct); everyone else reads it.
 */
export function AlertDrawer({ alert, alertId, isOpen, onClose, isLoading, error, onRetry, canAct, onAcknowledge, onCloseAlert, isPending }) {
  const a = alert;
  const { canAcknowledge, canClose } = alertActions(a, canAct);
  const sections = a
    ? [
        {
          id: 'concern',
          title: 'Concern',
          content: <p className="whitespace-pre-wrap break-words rounded-xl bg-background-secondary-default p-3">{a.summary}</p>,
        },
        {
          id: 'details',
          title: 'Details',
          content: (
            <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2">
              <dt className="text-text-secondary">Raised by</dt>
              <dd className="min-w-0 break-words">{a.raisedBy || 'Unknown'}</dd>
              <dt className="text-text-secondary">Raised</dt>
              <dd>{formatWhen(a.created_at)}</dd>
              <dt className="text-text-secondary">Reach them on</dt>
              <dd className="min-w-0 break-words">{a.contact_now || none()}</dd>
              <dt className="text-text-secondary">Client</dt>
              <dd>{a.client_ref || none()}</dd>
              <dt className="text-text-secondary">Acknowledged</dt>
              <dd>{a.acknowledged_at ? formatWhen(a.acknowledged_at) : none('Not yet')}</dd>
              {a.status === 'closed' ? (
                <>
                  <dt className="text-text-secondary">Closed</dt>
                  <dd>{formatWhen(a.updated_at) || none('—')}</dd>
                </>
              ) : null}
            </dl>
          ),
        },
        a.status === 'closed'
          ? {
              id: 'closing',
              title: 'Closing note',
              content: a.closed_note ? (
                <p className="whitespace-pre-wrap break-words rounded-xl bg-background-secondary-default p-3">{a.closed_note}</p>
              ) : (
                none('No note was left.')
              ),
            }
          : null,
        !canAct
          ? {
              id: 'readonly',
              title: 'Who can act',
              content: <p className="text-text-secondary">Only the clinical lead or an admin can acknowledge or close an alert.</p>,
            }
          : null,
      ].filter(Boolean)
    : [];

  const acknowledge = canAcknowledge
    ? { label: 'Acknowledge', icon: RiCheckboxCircleLine, onPress: () => onAcknowledge(a), isPending, isDisabled: isPending }
    : null;
  const close = canClose ? { label: 'Close alert', icon: RiCloseCircleLine, onPress: () => onCloseAlert(a), isDisabled: isPending } : null;

  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={a ? alertTitle(a) : undefined}
      aria-label={a ? undefined : 'Safety alert'}
      subtitle={a ? `Raised ${formatWhen(a.created_at)}` : undefined}
      chips={a ? [{ id: 'status', label: statusOf(a.status).label, color: statusOf(a.status).color }] : null}
      primaryAction={acknowledge || close || undefined}
      secondaryActions={acknowledge && close ? [{ ...close, variant: 'secondary' }] : undefined}
      sections={sections}
      size="md"
      isLoading={!a && isLoading}
      error={!a && !isLoading && alertId ? error || 'This alert isn’t among the newest 200, or you can’t see it.' : null}
      onRetry={onRetry}
    />
  );
}

/**
 * Close alert: an optional closing note (what was done) → PATCH
 * /safety/alerts/:id { status: 'closed', note }. Was a browser prompt.
 * A closed alert stays closed.
 */
export function CloseAlertForm({ alert, onClose, onSaved }) {
  const initialValues = useMemo(() => ({ note: '' }), []);
  return (
    <FormDrawer
      isOpen={Boolean(alert)}
      onClose={onClose}
      title="Close alert"
      description={alert ? alertTitle(alert) : undefined}
      initialValues={initialValues}
      validate={validateClose}
      onSubmit={(v) => safetyApi.update(alert.id, closeBody(v))}
      onSaved={onSaved}
      submitLabel="Close alert"
      pendingLabel="Closing…"
    >
      {(form) => (
        <>
          <Textarea label="Closing note" rows={5} maxLength={1000} placeholder="What was done" {...form.field('note')} />
          <Hint>Optional. A closed alert can’t be opened again.</Hint>
        </>
      )}
    </FormDrawer>
  );
}

/**
 * Clinical lead: who safety alerts are emailed to, a backup email and the
 * lead's mobile for WhatsApp → PUT /safety/lead (admins only).
 */
export function LeadForm({ isOpen, lead, onClose, onSaved }) {
  const initialValues = useMemo(() => leadValues(lead), [lead]);
  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Clinical lead"
      description="Safety alerts are emailed to them at once."
      initialValues={initialValues}
      validate={validateLead}
      onSubmit={(v) => safetyApi.setLead(leadBody(v))}
      onSaved={onSaved}
    >
      {(form) => (
        <>
          <PeoplePicker
            label="Clinical lead"
            placeholder="Pick the clinical lead"
            value={form.values.person}
            onChange={(v) => form.setValue('person', v)}
            error={form.errors.person}
          />
          <Input label="Backup email" type="email" autoComplete="off" placeholder="Optional" {...form.field('backup')} />
          <Input label="Lead’s mobile for WhatsApp" type="tel" autoComplete="off" placeholder="Optional" {...form.field('phone')} />
          <Hint>Leave a field empty to clear it.</Hint>
        </>
      )}
    </FormDrawer>
  );
}
