'use client';

import { useEffect, useMemo, useState } from 'react';
import { RiArrowLeftRightLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Input } from '@/components/board/base/input/input';
import { Textarea } from '@/components/board/base/textarea/textarea';
import { toast } from '@/components/board/base/toast/toast';
import { FormDrawer } from '@/components/admin/kit';
import { PageSpinner } from '@/components/admin/kit/pageUi';
import { adminApi } from '@/lib/api/staff';
import { COUPLE_PACKAGE_OPTIONS, coupleCountError, pickTypeChoice, typeChoiceOf, typeSessionCount } from '@/lib/coupleType';
import { kindWhenEdited } from '@/lib/sessionLengths';
import { loadBooking } from '../BookingDrawer';
import { clientEmail, clientName, therapistName } from '../bookingFormat';
import FreeTimes, { clearFreeTimesCache } from './FreeTimes';
import { DateField, ErrorText, FormSection, SelectField, TimeSelects } from './fields';
import { MINUTES_5, num } from './formUtils';
import { ClientPicker, TherapistPicker } from './pickers';
import { pickStatus, typePrice } from '@/lib/cancelledPrice';
import { sessionChanged, sessionChanges, sessionValues, therapistAmountNote } from '@/lib/sessionEdit';
import ReloadSession from './ReloadSession';
import { childNameOf } from '@/lib/childName';

export const EDIT_STATUSES = [
  { value: 'booked', label: 'Booked' },
  { value: 'pending', label: 'Pending' },
  { value: 'rescheduled', label: 'Rescheduled' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'no_show', label: 'No-show' },
  { value: 'refund_request', label: 'Refund request' },
];

const SESSION_TYPES = [
  { value: 'individual', label: 'Individual' },
  { value: 'couple', label: 'Couple' },
  ...COUPLE_PACKAGE_OPTIONS,
  { value: 'package', label: 'Package session' },
  { value: 'free_assessment', label: 'Free assessment' },
];

const PAYMENT_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'upi', label: 'UPI' },
  { value: 'netbanking', label: 'Net banking' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'other', label: 'Other' },
];

/** The options, plus the record's own value when it isn't one of them. */
const withCurrent = (options, value) =>
  !value || options.some((o) => o.value === value) ? options : [...options, { value, label: value }];

const str = (v) => (v === null || v === undefined ? '' : String(v));
const therapistIdOf = (b) => b?.psychologist_id || b?.psychologist?.id || '';
const clientIdOf = (b) => b?.client_id || b?.client?.id || '';

/** The session's values, and which session type choice they are (lib/coupleType; not sent). */
const formValues = (session) => {
  const values = sessionValues(session);
  return { ...values, type_choice: typeChoiceOf(values) };
};

/** Field errors: therapist, client, date, time and status are required. */
export function validateEdit(v) {
  return {
    psychologist_id: v.psychologist_id ? null : 'Pick a therapist.',
    client_id: v.client_id ? null : 'Pick a client.',
    scheduled_date: v.scheduled_date ? null : 'Pick a date.',
    scheduled_time: v.scheduled_time ? null : 'Pick a time.',
    status: v.status ? null : 'Pick a status.',
    therapist_commission: num(v.therapist_commission) < 0 ? 'Enter 0 or more.' : null,
    session_count: coupleCountError(v),
  };
}

function Assigned({ label, name, detail, onReassign, isOpen }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border-button-default px-3 py-2">
      <div className="flex min-w-0 flex-col">
        <span className="text-caption-1-medium text-text-secondary">{label}</span>
        <span className="truncate text-body-medium text-text-primary">{name || '—'}</span>
        {detail ? <span className="truncate text-caption-1-regular text-text-secondary">{detail}</span> : null}
      </div>
      <Button type="button" variant="secondary" size="small" leadingIcon={RiArrowLeftRightLine} onClick={onReassign}>
        {isOpen ? 'Keep current' : 'Reassign'}
      </Button>
    </div>
  );
}

function EditFields({ form, session }) {
  const [pickTherapist, setPickTherapist] = useState(false);
  const [pickClient, setPickClient] = useState(false);
  const v = form.values;
  const c = session?.client;
  const initialClient = clientIdOf(session)
    ? { id: str(clientIdOf(session)), label: clientName(session) || 'Client', email: clientEmail(session) }
    : null;

  return (
    <>
      <FormSection title="Who">
        <Assigned
          label="Therapist now"
          name={therapistName(session)}
          isOpen={pickTherapist}
          onReassign={() => {
            if (pickTherapist) form.setValue('psychologist_id', str(therapistIdOf(session)));
            setPickTherapist((o) => !o);
          }}
        />
        {pickTherapist || form.errors.psychologist_id ? (
          <TherapistPicker
            label="New therapist"
            isRequired
            value={v.psychologist_id}
            onChange={(id) => form.setValue('psychologist_id', id)}
            error={form.errors.psychologist_id}
            hint="The new therapist is notified."
          />
        ) : null}
        <Assigned
          label="Client now"
          name={clientName(session)}
          detail={childNameOf(c) ? `Child: ${childNameOf(c)}${c.child_age ? ` (${c.child_age}y)` : ''}` : clientEmail(session)}
          isOpen={pickClient}
          onReassign={() => {
            if (pickClient) form.setValue('client_id', str(clientIdOf(session)));
            setPickClient((o) => !o);
          }}
        />
        {pickClient || form.errors.client_id ? (
          <ClientPicker
            label="New client"
            isRequired
            initial={initialClient}
            value={v.client_id}
            onChange={(id) => form.setValue('client_id', id)}
            error={form.errors.client_id}
          />
        ) : null}
      </FormSection>

      <FormSection title="When">
        <DateField
          label="Date"
          isRequired
          value={v.scheduled_date}
          onChange={(d) => form.setValue('scheduled_date', d)}
          error={form.errors.scheduled_date}
        />
        <TimeSelects
          label="Time"
          isRequired
          minutes={MINUTES_5}
          value={v.scheduled_time}
          onChange={(t) => form.setValue('scheduled_time', t)}
          error={form.errors.scheduled_time}
        />
        {v.psychologist_id && v.scheduled_date ? (
          <FreeTimes
            suggestionsOnly
            psychologistId={v.psychologist_id}
            date={v.scheduled_date}
            kind={kindWhenEdited(session, v.session_type)}
            excludeSessionId={session?.id}
            value={v.scheduled_time}
            onChange={(t) => form.setValue('scheduled_time', t)}
          />
        ) : null}
        <DateField
          label="Original date"
          value={v.original_scheduled_date}
          onChange={(d) => form.setValue('original_scheduled_date', d)}
        />
      </FormSection>

      <FormSection title="Session and package">
        <SelectField
          label="Session type"
          options={withCurrent(SESSION_TYPES, v.type_choice)}
          value={v.type_choice}
          onChange={(x) => form.setValues(pickTypeChoice(x, v, sessionValues(session)))}
          placeholder="None"
        />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Sessions in package" type="number" placeholder="None" {...form.field('session_count')} onChange={(n) => form.setValues(typeSessionCount(n, v))} />
          <Input label="Session number" type="number" placeholder="None" {...form.field('package_session_number')} />
        </div>
        <Input label="Package group ID" placeholder="None" {...form.field('package_group_id')} />
        <Input label="Package catalog ID" placeholder="None" {...form.field('package_id')} />
      </FormSection>

      <FormSection title="Status and money">
        <SelectField
          label="Status"
          isRequired
          options={withCurrent(EDIT_STATUSES, v.status)}
          value={v.status}
          onChange={(x) => form.setValues(pickStatus(v, x, session?.status))}
          error={form.errors.status}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Price (₹)" type="number" min={0} step={0.01} {...form.field('price')} onChange={(x) => form.setValues(typePrice(x))} />
          <Input label="Commission (₹)" type="number" min={0} step={0.01} {...form.field('therapist_commission')} />
        </div>
        <SelectField
          label="Payment method"
          options={withCurrent(PAYMENT_METHODS, v.payment_method)}
          value={v.payment_method}
          onChange={(x) => form.setValue('payment_method', x)}
        />
        <Input label="Transaction ID" placeholder="Transaction ID" {...form.field('transaction_id')} />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Razorpay order" placeholder="order_…" {...form.field('razorpay_order_id')} />
          <Input label="Razorpay payment" placeholder="pay_…" {...form.field('razorpay_payment_id')} />
        </div>
      </FormSection>

      <FormSection title="Notes and report">
        <Input label="Title (calendar event)" placeholder="None" {...form.field('summary')} />
        <Textarea label="Booking notes (from checkout)" rows={3} placeholder="None" {...form.field('notes')} />
        <Textarea label="Therapist’s session notes" rows={3} placeholder="None" {...form.field('session_notes')} />
        <Textarea label="Summary shared with the client" rows={3} placeholder="None" {...form.field('session_summary')} />
        <Input label="Report (URL, PDF or text)" placeholder="None" {...form.field('report')} />
      </FormSection>
    </>
  );
}

/** In place of the boxes: the spinner, or that the record could not load. */
function NotLoaded({ error, onRetry }) {
  if (!error) return <PageSpinner label="Loading booking" className="py-10" />;
  return (
    <div className="flex flex-col items-start gap-3 py-6">
      <ErrorText>Couldn’t load this booking.</ErrorText>
      <Button type="button" variant="secondary" size="small" onClick={onRetry}>Try again</Button>
    </div>
  );
}

/**
 * Edit a booking (was AdminEditSessionModal; also "Edit notes" in the
 * drawer): who, when, session and package fields, status, money, payment
 * references, notes and report. PUT /admin/sessions/:id.
 *
 * It shows no boxes before the full record (GET /admin/sessions/:id, read anew each
 * time: the drawer's copy may be from before the last save) is in, and none when it
 * could not load. A box filled from the list's row would hide what is stored, and
 * the difference would be sent as if somebody had typed it. Only what was changed
 * is sent (lib/sessionEdit).
 *
 * Each booking, and each opening, gets its own form, so what was typed or is still
 * being read for one never reaches the next.
 */
export default function EditBookingForm(props) {
  const isOpen = Boolean(props.isOpen);
  const [opened, setOpened] = useState({ isOpen, times: 0 });
  if (opened.isOpen !== isOpen) setOpened({ isOpen, times: opened.times + (isOpen ? 1 : 0) });
  return <EditForm key={`${props.booking?.id ?? 'none'} ${opened.times}`} {...props} />;
}

function EditForm({ isOpen, booking, onClose, actions }) {
  const [{ session: loaded, error }, setDetails] = useState({ session: null, error: null });
  const [attempt, setAttempt] = useState(0);
  const id = booking?.id ?? null;

  useEffect(() => {
    if (!isOpen || !id) return undefined;
    let live = true;
    loadBooking(id, true)
      .then((session) => live && setDetails({ session, error: null }))
      .catch((e) => live && setDetails({ session: null, error: e }));
    return () => {
      live = false;
    };
  }, [isOpen, id, attempt]);

  const session = loaded || booking;
  const initialValues = useMemo(() => formValues(session), [session]);

  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Edit booking"
      description={booking ? `${clientName(booking) || 'Booking'} · ${String(booking.id).slice(0, 8)}` : undefined}
      size="lg"
      initialValues={initialValues}
      validate={validateEdit}
      onSubmit={async (values) => {
        const body = sessionChanges(values, session);
        if (!Object.keys(body).length) return { nothing: true };
        const res = await adminApi.updateSession(session.id, body);
        if (!res?.success) throw new Error(res?.message || 'Couldn’t save the booking.');
        return { data: res.data, doctorChanged: Boolean(body.psychologist_id), note: therapistAmountNote(values, session, res.data) };
      }}
      onSaved={({ nothing, data, doctorChanged, note }) => {
        if (nothing) return;
        clearFreeTimesCache();
        const undoOffered = actions.editSaved(session, data);
        if (note) toast.info(note);
        if (!undoOffered) {
          toast.success(`${clientName(session) || 'Booking'}: saved`, {
            description: doctorChanged ? 'The new therapist has been notified.' : undefined,
          });
        }
      }}
      submitLabel="Save changes"
      isSubmitDisabled={!loaded}
      submitDisabledLabel={error ? undefined : 'Loading…'}
    >
      {(form) => (!loaded ? (
        <NotLoaded
          error={error}
          onRetry={() => {
            setDetails({ session: null, error: null });
            setAttempt((n) => n + 1);
          }}
        />
      ) : (
        <>
          {sessionChanged(form.error) ? (
            <ReloadSession
              id={id}
              onLoaded={(fresh) => {
                setDetails({ session: fresh, error: null });
                form.reset(formValues(fresh));
              }}
            />
          ) : null}
          <EditFields form={form} session={session} />
        </>
      ))}
    </FormDrawer>
  );
}
