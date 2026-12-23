'use client';

import { usePathname } from 'next/navigation';
import { RiCalendarCheckLine, RiCalendarCloseLine, RiExternalLinkLine } from '@remixicon/react';
import { ButtonLink } from '@/components/board/base/buttons/button';
import { Textarea } from '@/components/board/base/textarea/textarea';
import { DetailDrawer, FormDrawer } from '@/components/admin/kit';
import { ClientLink, bookingHref } from '@/components/admin/clients';
import { STATUSES, clientOf, formatDate, formatStamp, formatTime, sessionTypeLabel, therapistOf } from './rescheduleFormat';
import { childNameOf } from '@/lib/childName';

function Field({ label, children, mono = false }) {
  const empty = children == null || children === '' || children === 'N/A';
  return (
    <>
      <dt className="text-text-secondary">{label}</dt>
      <dd className={mono ? 'min-w-0 break-all font-mono text-caption-1-regular text-text-primary' : 'min-w-0 break-words text-text-primary'}>
        {empty ? <span className="text-text-tertiary">N/A</span> : children}
      </dd>
    </>
  );
}

function When({ title, date, time, tone }) {
  return (
    <div className={`flex flex-col gap-1 rounded-xl border border-border-button-default p-3 ${tone}`}>
      <p className="text-caption-1-medium uppercase text-text-secondary">{title}</p>
      {date && time ? (
        <>
          <p className="text-body-medium text-text-primary">{formatDate(date)}</p>
          <p className="text-body-regular text-text-secondary">{formatTime(time)}</p>
        </>
      ) : (
        <p className="text-body-regular text-text-tertiary">N/A</p>
      )}
    </div>
  );
}

/**
 * RescheduleDrawer: one reschedule request (`?request=<notification id>`),
 * with every field of the old details modal: the current and requested
 * times, the client's message, the client, the therapist and the session
 * (with a link to its booking). Approve and Decline while it is pending.
 */
export default function RescheduleDrawer({ request, requestId, isOpen, onClose, isLoading, error, onRetry, onApprove, onDecline, busyId }) {
  const pathname = usePathname();
  const r = request;
  const client = r ? clientOf(r) : null;
  const therapist = r ? therapistOf(r) : null;
  const session = r?.session || null;
  const pending = r?.state === 'pending';
  const busy = Boolean(r && busyId === r.id);

  const sections = r
    ? [
        {
          id: 'schedule',
          title: 'Schedule',
          content: (
            <div className="grid grid-cols-2 gap-3">
              <When title="Current schedule" date={r.info.originalDate} time={r.info.originalTime} tone="bg-background-secondary-default" />
              <When title="Requested schedule" date={r.info.newDate} time={r.info.newTime} tone="bg-background-tertiary-default" />
            </div>
          ),
        },
        {
          id: 'message',
          title: 'Client’s request message',
          content: r.info.reason ? (
            <p className="whitespace-pre-wrap text-body-regular italic text-text-primary">“{r.info.reason}”</p>
          ) : (
            <p className="text-body-regular text-text-tertiary">No reason provided by the client.</p>
          ),
        },
        {
          id: 'client',
          title: 'Client',
          content: (
            <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2">
              <Field label="Client">
                <ClientLink clientId={r.clientId}>{r.clientLabel}</ClientLink>
              </Field>
              <Field label="Client ID" mono>
                {client?.id}
              </Field>
              {client?.schedule_name ? <Field label="Schedule">{client.schedule_name}</Field> : null}
              {childNameOf(client) ? <Field label="Child">{childNameOf(client)}</Field> : null}
              {client?.child_age ? <Field label="Age">{`${client.child_age} yrs`}</Field> : null}
              <Field label="Phone">{client?.phone_number}</Field>
              <Field label="Email">{client?.user?.email || client?.email}</Field>
            </dl>
          ),
        },
        therapist
          ? {
              id: 'therapist',
              title: 'Therapist',
              content: (
                <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2">
                  <Field label="Therapist">{r.therapistLabel}</Field>
                  <Field label="Email">{therapist.email}</Field>
                  {therapist.phone ? <Field label="Phone">{therapist.phone}</Field> : null}
                </dl>
              ),
            }
          : null,
        {
          id: 'session',
          title: 'Session',
          content: (
            <div className="flex flex-col gap-3">
              <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2">
                <Field label="Session ID" mono>
                  {session?.id}
                </Field>
                <Field label="Type">{sessionTypeLabel(session)}</Field>
                <Field label="Request type">{r.requestType.label}</Field>
                <Field label="Requested">{formatStamp(r.created_at)}</Field>
              </dl>
              {r.sessionId ? (
                <div>
                  <ButtonLink href={bookingHref(r.sessionId, pathname)} variant="secondary" size="small" leadingIcon={RiExternalLinkLine}>
                    Open the booking
                  </ButtonLink>
                </div>
              ) : null}
            </div>
          ),
        },
      ].filter(Boolean)
    : [];

  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={r ? r.clientLabel : undefined}
      aria-label={r ? undefined : 'Reschedule request'}
      subtitle={r ? `Reschedule request · ${r.therapistLabel}` : undefined}
      chips={r ? [{ id: 'status', label: STATUSES[r.state].label, color: STATUSES[r.state].color }] : null}
      primaryAction={
        pending
          ? { id: 'approve', label: busy ? 'Processing…' : 'Approve', icon: RiCalendarCheckLine, isPending: busy, onPress: () => onApprove(r) }
          : null
      }
      secondaryActions={
        pending ? [{ id: 'decline', label: 'Decline', icon: RiCalendarCloseLine, isDisabled: busy, onPress: () => onDecline(r) }] : []
      }
      sections={sections}
      isLoading={!r && isLoading}
      error={!r && !isLoading ? error || (requestId ? 'This reschedule request isn’t there any more.' : null) : null}
      onRetry={onRetry}
    />
  );
}

/**
 * DeclineForm: the old "Decline Reschedule Request" modal as a form drawer.
 * The reason is optional, as before; Decline sends
 * PUT /admin/reschedule-requests/:id { action: 'reject', reason }.
 */
export function DeclineForm({ request, isOpen, onClose, onSubmit, onSaved }) {
  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Decline reschedule request"
      description={request ? `${request.clientLabel} · ${formatDate(request.info.newDate)} ${request.info.newTime ? formatTime(request.info.newTime) : ''}`.trim() : undefined}
      initialValues={{ reason: '' }}
      onSubmit={(values) => onSubmit(request, values.reason)}
      onSaved={onSaved}
      submitLabel="Decline"
      pendingLabel="Processing…"
      size="md"
    >
      {(form) => (
        <div className="flex flex-col gap-2">
          <p className="text-body-regular text-text-secondary">Please provide a reason for declining this reschedule request (optional):</p>
          <Textarea aria-label="Reason for declining" rows={4} placeholder="Enter reason for declining..." {...form.field('reason')} />
        </div>
      )}
    </FormDrawer>
  );
}
