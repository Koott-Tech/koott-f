'use client';

import { useEffect, useInsertionEffect, useMemo, useRef, useState } from 'react';
import { RiCalendarScheduleLine, RiEditLine, RiExternalLinkLine, RiVideoOnLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Chip } from '@/components/board/base/badges/chip';
import { toast } from '@/components/board/base/toast/toast';
import { DetailDrawer, HistorySection } from '@/components/admin/kit';
import { ClientLink } from '@/components/admin/clients/ClientLink';
import { sessionsApi } from '@/lib/api/staff';
import { sessionBookedAtIso } from '@/lib/sessionBookedAt';
import { readReport } from '@/lib/sessionReport';
import { Notice } from './forms/fields';
import {
  RECORD_NOTE,
  allowedActions,
  bookedBy,
  clientEmail,
  clientName,
  clientPhone,
  extraChips,
  formatDate,
  formatPrice,
  formatStamp,
  formatTime,
  getMeetLink,
  hasFeedback,
  packageLabel,
  receivedThrough,
  sessionTypeChip,
  sourceLabel,
  statusChip,
  therapistName,
} from './bookingFormat';

// One booking's details, kept briefly: reopening the drawer within this
// window reuses them (the admin API is rate limited per person).
const CACHE_MS = 30_000;
const cache = new Map(); // id → { at, promise }

/** Forget cached booking details (one, or all). */
export function clearBookingCache(id) {
  if (id == null) cache.clear();
  else cache.delete(String(id));
}

/** GET /admin/sessions/:id, cached 30 s (also used by the edit form). */
export function loadBooking(id, force) {
  const key = String(id);
  const hit = cache.get(key);
  if (!force && hit && Date.now() - hit.at < CACHE_MS) return hit.promise;
  const promise = sessionsApi.getSessionDetails(id).then((res) => {
    if (!res?.success) throw new Error(res?.message || 'Couldn’t load this booking.');
    // { data: { session } }, or (legacy) { data: session }
    const session = res.data?.session ?? (res.data && typeof res.data === 'object' && res.data.id ? res.data : null);
    if (!session) throw new Error('Couldn’t load this booking.');
    return session;
  });
  cache.set(key, { at: Date.now(), promise });
  promise.catch(() => {
    if (cache.get(key)?.promise === promise) cache.delete(key);
  });
  return promise;
}

function Field({ label, children }) {
  return (
    <>
      <dt className="text-text-secondary">{label}</dt>
      <dd className="min-w-0 break-words text-text-primary">{children ?? '—'}</dd>
    </>
  );
}

function Note({ title, children }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-border-button-default bg-background-secondary-default p-3">
      <p className="text-caption-1-medium text-text-secondary uppercase">{title}</p>
      <p className="whitespace-pre-wrap text-body-regular text-text-primary">{children}</p>
    </div>
  );
}

const toPress = (a) => (a ? { ...a, onPress: a.onAction } : null);

/**
 * BookingDrawer: one booking in the right-hand drawer (admin redesign S3.1).
 * Header actions, then Details, Feedback, Message to Operations, Notes and
 * History.
 *
 * Props:
 * - bookingId, isOpen, onClose: from useDrawerParam('booking').
 * - actions: the page's useBookingActions result (buttons, menu, version).
 * - listRow: the row from the table, shown at once while the full details
 *   load (one GET /admin/sessions/:id per open, cached 30 s; again after
 *   each change, on actions.version).
 * - patch: optimistic fields to show over the loaded details (an Undo-able
 *   change in flight); onLoaded(id) fires when fresh details arrive, so the
 *   page can drop it.
 * - autoAction: 'refund' asks Cancel + refund once the booking is known
 *   (the inbox's ?refund=<id> link); onAutoActionDone() then clears it.
 */
export default function BookingDrawer({
  bookingId,
  isOpen,
  onClose,
  actions,
  listRow = null,
  patch = null,
  onLoaded,
  autoAction = null,
  onAutoActionDone,
}) {
  const [state, setState] = useState({ id: null, booking: null, error: null });
  const [attempt, setAttempt] = useState(0);
  const version = actions?.version ?? 0;
  const firstVersion = useRef(version);
  const onLoadedRef = useRef(onLoaded);
  useInsertionEffect(() => {
    onLoadedRef.current = onLoaded;
  });

  useEffect(() => {
    if (!isOpen || !bookingId) return undefined;
    let live = true;
    const force = attempt > 0 || version !== firstVersion.current;
    setState((s) => (s.id === bookingId ? { ...s, error: null } : { id: bookingId, booking: null, error: null }));
    loadBooking(bookingId, force)
      .then((booking) => {
        if (!live) return;
        setState({ id: bookingId, booking, error: null });
        onLoadedRef.current?.(bookingId);
      })
      .catch((error) => live && setState((s) => ({ ...s, id: bookingId, error })));
    return () => {
      live = false;
    };
  }, [isOpen, bookingId, attempt, version]);

  const loaded = state.id === bookingId ? state.booking : null;
  const base = loaded ?? (listRow && String(listRow.id) === String(bookingId) ? listRow : null);
  const booking = useMemo(() => (base ? { ...base, ...(patch || {}) } : null), [base, patch]);
  const error = state.id === bookingId && !booking ? state.error : null;

  // ?refund=<id>: ask once the full details are in (not the list row, which
  // may be older).
  const autoDone = useRef(false);
  const fresh = loaded ? booking : null;
  useEffect(() => {
    if (autoAction !== 'refund' || !fresh || !actions || autoDone.current) return;
    autoDone.current = true;
    const booking = fresh;
    if (allowedActions(booking).cancelRefund) actions.askCancelRefund(booking);
    else {
      toast.info(`This booking is ${statusChip(booking).label.toLowerCase()}: there is nothing to cancel.`, {
        description: 'An open refund request waits for Operations under Refund requests.',
      });
    }
    onAutoActionDone?.();
  }, [autoAction, fresh, actions, onAutoActionDone]);
  useEffect(() => {
    if (!autoAction) autoDone.current = false;
  }, [autoAction]);

  const can = booking ? allowedActions(booking) : null;
  const primary = booking ? toPress(actions?.primaryFor(booking)) : null;
  const secondary = [];
  if (booking && can.meet && primary?.id !== 'meet') {
    secondary.push({ id: 'meet', label: 'Open Meet', icon: RiVideoOnLine, onPress: () => actions.openMeet(booking) });
  }
  if (booking && can.reschedule && primary?.id !== 'reschedule') {
    secondary.push({ id: 'reschedule', label: 'Reschedule', icon: RiCalendarScheduleLine, onPress: () => actions.reschedule(booking) });
  }
  const shown = new Set([primary?.id, ...secondary.map((a) => a.id)]);
  const menu = booking
    ? actions.menuFor(booking, { inDrawer: true }).filter((a) => !shown.has(a.id)).map(toPress)
    : [];

  const type = booking ? sessionTypeChip(booking) : null;
  const meet = booking ? getMeetLink(booking) : null;
  const report = booking?.status === 'completed' ? readReport(booking.report || booking.session_notes) : null;
  const notes = booking
    ? [
        ['Notes', booking.notes],
        ['Summary', booking.summary],
        ['Session notes', booking.status === 'completed' ? null : booking.session_notes],
        ['Session summary', booking.session_summary],
      ].filter(([, v]) => typeof v === 'string' && v.trim())
    : [];

  const sections = booking
    ? [
        {
          id: 'details',
          title: 'Details',
          content: (
            <>
            {bookedBy(booking) === 'record' ? <Notice className="mb-3">{RECORD_NOTE}</Notice> : null}
            <dl className="grid grid-cols-[8.5rem_1fr] gap-x-4 gap-y-2">
              <Field label="Status">{statusChip(booking).label}</Field>
              <Field label="Client">
                <ClientLink clientId={booking.client_id || booking.client?.id}>{clientName(booking) || '—'}</ClientLink>
              </Field>
              <Field label="Email">{clientEmail(booking) || '—'}</Field>
              <Field label="Phone">{clientPhone(booking) || '—'}</Field>
              <Field label="Therapist">{therapistName(booking) || '—'}</Field>
              <Field label="Date">{formatDate(booking.scheduled_date)}</Field>
              <Field label="Time">{formatTime(booking.scheduled_time)}</Field>
              {booking.status === 'rescheduled' && booking.original_scheduled_date ? (
                <Field label="Original date">{formatDate(booking.original_scheduled_date)}</Field>
              ) : null}
              <Field label="Price">{formatPrice(booking.price)}</Field>
              <Field label="Received through">{receivedThrough(booking)}</Field>
              <Field label="Session type">
                {/* A couple's session by its own mark: its plan may be one for a single person. */}
                {booking.session_type !== 'couple' && (booking.package_id || booking.package) ? packageLabel(booking.package || {}) : type.label}
              </Field>
              <Field label="Source">
                {/* A list row without the mark: the full record, on its way, has it. */}
                {loaded || booking.booked_by !== undefined ? sourceLabel(booking) : '—'}
              </Field>
              {booking.session_type === 'assessment' && booking.assessment_title ? (
                <Field label="Assessment">{booking.assessment_title}</Field>
              ) : null}
              <Field label="Booked at">{formatStamp(sessionBookedAtIso(booking))}</Field>
              {meet ? (
                <Field label="Meet">
                  <a
                    href={meet.startsWith('http') ? meet : `https://${meet}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-text-primary underline underline-offset-2"
                  >
                    Open link <RiExternalLinkLine className="size-3.5" aria-hidden />
                  </a>
                </Field>
              ) : null}
              <Field label="Booking ID">
                <span className="font-mono text-caption-1-regular">{booking.id}</span>
              </Field>
            </dl>
            </>
          ),
        },
        hasFeedback(booking)
          ? {
              id: 'feedback',
              title: 'Client feedback',
              content: (
                <div className="flex flex-col gap-2">
                  {booking.rating ? <p>{booking.rating} out of 5 stars</p> : null}
                  <p className="whitespace-pre-line text-text-secondary">
                    {booking.feedback || booking.client_feedback || 'No feedback written.'}
                  </p>
                </div>
              ),
            }
          : null,
        report
          ? {
              id: 'message',
              title: 'Message to Operations',
              content: (
                <div className="flex flex-col gap-3">
                  {report.client_opening_statement ? <Note title="Client opening statement">{report.client_opening_statement}</Note> : null}
                  {report.message_to_operations ? (
                    <Note title="Operations note">{report.message_to_operations}</Note>
                  ) : (
                    <p className="text-text-secondary">No message to Operations.</p>
                  )}
                  {report.attachments.length ? (
                    <div className="flex flex-wrap gap-2">
                      {report.attachments.map((att, i) => (
                        <a
                          key={`${att.url}-${i}`}
                          href={att.url.startsWith('/') && typeof window !== 'undefined' ? `${window.location.origin}${att.url}` : att.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-border-button-default px-2.5 py-1 text-caption-1-medium text-text-primary hover:bg-background-primary-hover"
                        >
                          {att.filename || `Attachment ${i + 1}`}
                          <RiExternalLinkLine className="size-3.5" aria-hidden />
                        </a>
                      ))}
                    </div>
                  ) : null}
                </div>
              ),
            }
          : null,
        {
          id: 'notes',
          title: 'Notes',
          content: (
            <div className="flex flex-col gap-3">
              {notes.length ? (
                notes.map(([label, text]) => (
                  <Note key={label} title={label}>
                    {text}
                  </Note>
                ))
              ) : (
                <p className="text-text-secondary">No notes.</p>
              )}
              <div>
                <Button variant="secondary" size="small" leadingIcon={RiEditLine} onClick={() => actions.edit(booking)}>
                  Edit notes
                </Button>
              </div>
            </div>
          ),
        },
        {
          id: 'history',
          title: 'History',
          content: <HistorySection recordId={booking.id} reloadKey={version} />,
        },
      ]
    : undefined;

  const chips = booking
    ? [
        statusChip(booking),
        type,
        ...extraChips(booking).map((chip) => (
          <Chip key={chip.label} variant="caption" color={chip.color} title={chip.title}>
            {chip.label}
          </Chip>
        )),
      ]
    : undefined;

  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      aria-label="Booking"
      title={booking ? clientName(booking) || 'Booking' : error ? 'Booking' : undefined}
      subtitle={
        booking
          ? `${therapistName(booking) || 'No therapist'} · ${formatDate(booking.scheduled_date)} at ${formatTime(booking.scheduled_time)}`
          : undefined
      }
      chips={chips}
      primaryAction={primary || undefined}
      secondaryActions={secondary}
      menuActions={menu}
      sections={sections}
      isLoading={!booking && !error}
      error={error}
      onRetry={() => setAttempt((n) => n + 1)}
    />
  );
}
