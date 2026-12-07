'use client';

import { usePathname } from 'next/navigation';
import { RiExternalLinkLine } from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { ButtonLink } from '@/components/board/base/buttons/button';
import { DetailDrawer } from '@/components/admin/kit';
import { ClientLink, bookingHref } from '@/components/admin/clients';
import { cx } from '@/lib/board/cx';
import { SLOTS, formatDate, formatTime, progressMeta, sessionStatus, therapistName } from './assessmentFormat';

function Field({ label, children, mono = false }) {
  const empty = children == null || children === '';
  return (
    <>
      <dt className="text-text-secondary">{label}</dt>
      <dd className={mono ? 'min-w-0 break-all font-mono text-caption-1-regular text-text-primary' : 'min-w-0 break-words text-text-primary'}>
        {empty ? <span className="text-text-tertiary">—</span> : children}
      </dd>
    </>
  );
}

function TextBox({ title, children }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-border-button-default bg-background-secondary-default p-3">
      <p className="text-caption-1-medium uppercase text-text-secondary">{title}</p>
      <p className="whitespace-pre-wrap text-body-regular text-text-primary">{children}</p>
    </div>
  );
}

/** One slot: every field of the old "Assessment Session Details" modal. */
function SlotBody({ session, isFocused, pathname }) {
  if (!session) return <p className="text-body-regular italic text-text-tertiary">Session not created yet</p>;
  const status = sessionStatus(session.status);
  const p = session.psychologist;
  return (
    <div
      className={cx('flex flex-col gap-3', isFocused && 'rounded-xl border border-border-button-active p-3')}
      data-focused={isFocused || undefined}
    >
      <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2">
        <Field label="Status">
          <Chip variant="caption" color={status.color}>
            {status.label}
          </Chip>
        </Field>
        <Field label="Date">{session.scheduled_date ? formatDate(session.scheduled_date) : 'Not scheduled'}</Field>
        <Field label="Time">{session.scheduled_time ? formatTime(session.scheduled_time) : 'Not scheduled'}</Field>
        <Field label="Psychologist">{p ? therapistName(p) : <span className="italic text-text-tertiary">No psychologist assigned</span>}</Field>
        {p?.area_of_expertise ? <Field label="Expertise">{p.area_of_expertise}</Field> : null}
        {p?.email ? <Field label="Psychologist email">{p.email}</Field> : null}
        {session.amount ? <Field label="Amount">{`₹${session.amount}`}</Field> : null}
        <Field label="Session ID" mono>
          {session.id}
        </Field>
        {session.payment_id ? (
          <Field label="Payment ID" mono>
            {session.payment_id}
          </Field>
        ) : null}
        {session.created_at ? <Field label="Created">{formatDate(session.created_at)}</Field> : null}
        {session.updated_at ? <Field label="Last updated">{formatDate(session.updated_at)}</Field> : null}
      </dl>
      {session.session_summary ? <TextBox title="Session summary">{session.session_summary}</TextBox> : null}
      {session.session_notes ? <TextBox title="Session notes">{session.session_notes}</TextBox> : null}
      <div>
        <ButtonLink href={bookingHref(session.id, pathname)} variant="secondary" size="small" leadingIcon={RiExternalLinkLine}>
          Open the booking
        </ButtonLink>
      </div>
    </div>
  );
}

/**
 * AssessmentDrawer: one assessment package (`?assessment=<package key or
 * session id>`): the client, the assessment and its three sessions, each
 * with every field of the old details modal. Opened by a session id, that
 * session is outlined. Read-only, as before.
 */
export default function AssessmentDrawer({ group, focusSessionId, assessmentId, isOpen, onClose, isLoading, error, onRetry }) {
  const pathname = usePathname();
  const g = group;
  const client = g?.client;
  const progress = g ? progressMeta(g.progress) : null;

  const sections = g
    ? [
        {
          id: 'assessment',
          title: 'Assessment',
          content: (
            <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2">
              <Field label="Assessment">{g.title}</Field>
              <Field label="Progress">{`${g.completed}/${g.total} sessions completed`}</Field>
              <Field label="Client">
                <ClientLink clientId={g.client_id || client?.id}>{g.clientLabel}</ClientLink>
              </Field>
              {client?.phone_number ? <Field label="Phone">{client.phone_number}</Field> : null}
              {client?.user?.email ? <Field label="Email">{client.user.email}</Field> : null}
              {g.payment_id ? (
                <Field label="Payment ID" mono>
                  {g.payment_id}
                </Field>
              ) : null}
            </dl>
          ),
        },
        ...SLOTS.map((n) => {
          const session = g.sessions.find((s) => s.session_number === n);
          return {
            id: `session-${n}`,
            title: `Session ${n}`,
            content: <SlotBody session={session} isFocused={Boolean(session && focusSessionId && String(session.id) === String(focusSessionId))} pathname={pathname} />,
          };
        }),
      ]
    : [];

  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={g ? g.clientLabel : undefined}
      aria-label={g ? undefined : 'Assessment'}
      subtitle={g ? `${g.title} · ${g.completed}/${g.total} sessions completed` : undefined}
      chips={g ? [{ id: 'progress', label: progress.short, color: progress.color }] : null}
      sections={sections}
      isLoading={!g && isLoading}
      error={!g && !isLoading ? error || (assessmentId ? 'This assessment isn’t in the list. It may be older than the newest 500 assessment sessions.' : null) : null}
      onRetry={onRetry}
    />
  );
}
