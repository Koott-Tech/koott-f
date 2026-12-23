'use client';

import { useEffect, useMemo, useState } from 'react';
import { RiArrowLeftRightLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Input } from '@/components/board/base/input/input';
import { Textarea } from '@/components/board/base/textarea/textarea';
import { toast } from '@/components/board/base/toast/toast';
import { FormDrawer } from '@/components/admin/kit';
import { adminApi } from '@/lib/api/staff';
import { loadBooking } from '../BookingDrawer';
import { clientEmail, clientName, therapistName } from '../bookingFormat';
import FreeTimes, { clearFreeTimesCache, kindForPackageType } from './FreeTimes';
import { DateField, FormSection, SelectField, TimeSelects } from './fields';
import { MINUTES_5, hhmm, num, toYmd } from './formUtils';
import { ClientPicker, TherapistPicker } from './pickers';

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

/** The form's values for a session (the old edit modal's loadSessionData). */
export function editValuesFor(session) {
  const date = toYmd(session?.scheduled_date);
  return {
    psychologist_id: str(therapistIdOf(session)),
    client_id: str(clientIdOf(session)),
    scheduled_date: date,
    scheduled_time: hhmm(session?.scheduled_time),
    original_scheduled_date: toYmd(session?.original_scheduled_date) || date,
    status: session?.status || 'booked',
    price: str(session?.price),
    therapist_commission: str(session?.therapist_commission),
    session_type: session?.session_type || '',
    session_count: str(session?.session_count),
    package_session_number: str(session?.package_session_number),
    package_group_id: str(session?.package_group_id),
    package_id: str(session?.package_id),
    notes: session?.notes || '',
    summary: session?.summary || '',
    session_notes: session?.session_notes || '',
    session_summary: session?.session_summary || '',
    report: session?.report || '',
    payment_method: session?.payment?.payment_method || 'cash',
    transaction_id: session?.payment?.transaction_id || '',
    razorpay_order_id: session?.payment?.razorpay_order_id || '',
    razorpay_payment_id: session?.payment?.razorpay_payment_id || '',
  };
}

/** Field errors: therapist, client, date, time and status are required. */
export function validateEdit(v) {
  return {
    psychologist_id: v.psychologist_id ? null : 'Pick a therapist.',
    client_id: v.client_id ? null : 'Pick a client.',
    scheduled_date: v.scheduled_date ? null : 'Pick a date.',
    scheduled_time: v.scheduled_time ? null : 'Pick a time.',
    status: v.status ? null : 'Pick a status.',
    therapist_commission: num(v.therapist_commission) < 0 ? 'Enter 0 or more.' : null,
  };
}

const int = (v) => (v !== '' && v !== null && v !== undefined ? parseInt(v, 10) : null);
const textOrNull = (v) => String(v ?? '').trim() || null;

/** PUT /admin/sessions/:id body (the old edit modal's updateData). */
export function editBody(v, session) {
  const doctorChanged = v.psychologist_id !== str(therapistIdOf(session));
  const body = {
    psychologist_id: v.psychologist_id,
    client_id: v.client_id,
    scheduled_date: v.scheduled_date,
    scheduled_time: v.scheduled_time,
    status: v.status,
    payment_method: v.payment_method,
    transaction_id: textOrNull(v.transaction_id),
    razorpay_order_id: textOrNull(v.razorpay_order_id),
    razorpay_payment_id: textOrNull(v.razorpay_payment_id),
    notify_doctor: doctorChanged, // the server emails the new therapist
    session_type: v.session_type || null,
    session_count: int(v.session_count),
    package_session_number: int(v.package_session_number),
    package_group_id: textOrNull(v.package_group_id),
    package_id: textOrNull(v.package_id),
    notes: textOrNull(v.notes),
    summary: textOrNull(v.summary),
    session_notes: textOrNull(v.session_notes),
    session_summary: textOrNull(v.session_summary),
    report: textOrNull(v.report),
  };
  // The money only when it was changed: koott-b saves what it gets over what it has.
  ['price', 'therapist_commission'].forEach((key) => { if (v[key] !== str(session?.[key])) body[key] = num(v[key]); });
  const existingOriginal = session?.original_scheduled_date ? String(session.original_scheduled_date).slice(0, 10) : '';
  if (v.original_scheduled_date && v.original_scheduled_date !== existingOriginal) {
    body.original_scheduled_date = v.original_scheduled_date;
  }
  return { body, doctorChanged };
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
          detail={c?.child_name ? `Child: ${c.child_name}${c.child_age ? ` (${c.child_age}y)` : ''}` : clientEmail(session)}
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
            kind={kindForPackageType(session?.package?.package_type, v.session_type || session?.session_type)}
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
          options={withCurrent(SESSION_TYPES, v.session_type)}
          value={v.session_type}
          onChange={(x) => form.setValue('session_type', x)}
          placeholder="None"
        />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Sessions in package" type="number" placeholder="None" {...form.field('session_count')} />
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
          onChange={(x) =>
            // A cancellation or refund request zeroes the price, as before.
            form.setValues(x === 'cancelled' || x === 'refund_request' ? { status: x, price: '0' } : { status: x })
          }
          error={form.errors.status}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Price (₹)" type="number" min={0} step={0.01} {...form.field('price')} />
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

/**
 * Edit a booking (was AdminEditSessionModal; also "Edit notes" in the
 * drawer): who, when, session and package fields, status, money, payment
 * references, notes and report. PUT /admin/sessions/:id.
 *
 * It starts from the row it was opened with and takes the full record
 * (GET /admin/sessions/:id, cached with the drawer's) as soon as it loads;
 * Save waits for it, so fields the list doesn't carry aren't sent empty.
 */
export default function EditBookingForm({ isOpen, booking, onClose, actions }) {
  const [details, setDetails] = useState({ id: null, session: null, error: null });
  const id = booking?.id ?? null;

  useEffect(() => {
    if (!isOpen || !id) return undefined;
    let live = true;
    loadBooking(id)
      .then((session) => live && setDetails({ id, session, error: null }))
      .catch((error) => live && setDetails({ id, session: null, error }));
    return () => {
      live = false;
    };
  }, [isOpen, id]);

  const loaded = details.id === id ? details.session : null;
  const failed = details.id === id && details.error;
  const session = loaded || booking;
  const initialValues = useMemo(() => editValuesFor(session), [session]);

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
        const { body, doctorChanged } = editBody(values, session);
        const res = await adminApi.updateSession(session.id, body);
        if (!res?.success) throw new Error(res?.message || 'Couldn’t save the booking.');
        return { data: res.data, doctorChanged };
      }}
      onSaved={({ data, doctorChanged }) => {
        clearFreeTimesCache();
        const undoOffered = actions.editSaved(session, data);
        if (!undoOffered) {
          toast.success(`${clientName(session) || 'Booking'}: saved`, {
            description: doctorChanged ? 'The new therapist has been notified.' : undefined,
          });
        }
      }}
      submitLabel="Save changes"
      isSubmitDisabled={!loaded && !failed}
      submitDisabledLabel="Loading…"
    >
      {(form) => <EditFields form={form} session={session} />}
    </FormDrawer>
  );
}
