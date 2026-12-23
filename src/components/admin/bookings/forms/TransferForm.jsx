'use client';

import { useMemo, useState } from 'react';
import { Input } from '@/components/board/base/input/input';
import { Switch } from '@/components/board/base/switch/switch';
import { toast } from '@/components/board/base/toast/toast';
import { FormDrawer } from '@/components/admin/kit';
import { adminApi } from '@/lib/api/staff';
import { clientName, formatDate, formatTime, therapistName } from '../bookingFormat';
import { clearFreeTimesCache } from './FreeTimes';
import { DateField, FormSection, SelectField, SummaryCard, TimeSelects, UploadField } from './fields';
import { lengthToSend, longDate, num, time12, todayYmd, transferDuration } from './formUtils';
import { TherapistPicker } from './pickers';

const TRANSFER_FEE_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'razorpay', label: 'Razorpay' },
];

const currentTherapistId = (b) => b?.psychologist_id || b?.psychologist?.id || null;

/** Field errors for the transfer form (the old modal's rules). */
export function validateTransfer(values) {
  const errors = {};
  if (!values.psychologist_id) errors.psychologist_id = 'Pick the new therapist.';
  if (values.change_time) {
    if (!values.date) errors.date = 'Pick a date.';
    if (!values.time) errors.time = 'Pick a time.';
  }
  if (values.update_payment && values.fee_amount && !values.fee_receipt?.url) {
    errors.fee_receipt = 'Upload a payment screenshot for the additional amount.';
  }
  return errors;
}

/** POST /admin/sessions/:id/transfer body for this booking (its length: lengthToSend). */
export function transferBody(values, booking) {
  const new_duration = lengthToSend(booking, values.duration, transferDuration(booking));
  return {
    new_psychologist_id: values.psychologist_id,
    ...(new_duration === undefined ? {} : { new_duration }),
    ...(values.change_time && values.date ? { new_date: values.date } : {}),
    ...(values.change_time && values.time ? { new_time: values.time } : {}),
    ...(values.update_payment && values.fee_amount
      ? {
          transfer_fee_amount: num(values.fee_amount),
          transfer_fee_method: values.fee_method,
          transfer_fee_receipt_url: values.fee_receipt?.url,
        }
      : {}),
  };
}

/**
 * Transfer to another therapist (was AdminTransferSessionModal): the new
 * therapist, the length, optionally a new date and time, and optionally an
 * additional amount collected with its screenshot. The server emails both
 * therapists and makes a new Meet link; it can't be undone.
 */
export default function TransferForm({ isOpen, booking, onClose, actions }) {
  const [uploading, setUploading] = useState(false);
  const initialValues = useMemo(
    () => ({
      psychologist_id: '',
      duration: String(transferDuration(booking)),
      change_time: false,
      date: '',
      time: '',
      update_payment: false,
      fee_amount: '',
      fee_method: 'cash',
      fee_receipt: null,
    }),
    [booking],
  );

  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Transfer to another therapist"
      description={booking ? `${clientName(booking) || 'Session'} · ${formatDate(booking.scheduled_date)} at ${formatTime(booking.scheduled_time)}` : undefined}
      initialValues={initialValues}
      validate={validateTransfer}
      onSubmit={async (values) => {
        const res = await adminApi.transferSession(booking.id, transferBody(values, booking))
          .catch((error) => { actions.refused?.(booking, error); throw error; });
        if (!res?.success) throw new Error(res?.error || res?.message || 'Transfer failed.');
        return res.data;
      }}
      onSaved={(data) => {
        clearFreeTimesCache();
        toast.success(`${clientName(booking) || 'Session'}: transferred`, {
          description: data?.newMeetLink
            ? 'A new Meet link was created.'
            : 'No Meet link was made: the therapist may need to connect Google Calendar.',
        });
        actions.transferred(booking);
      }}
      submitLabel="Transfer"
      pendingLabel="Transferring…"
      isSubmitDisabled={uploading}
      submitDisabledLabel="Uploading…"
    >
      {(form) => (
        <>
          <SummaryCard
            rows={[
              ['Client', clientName(booking)],
              ['Therapist now', therapistName(booking)],
              ['Time now', booking ? `${formatDate(booking.scheduled_date)} at ${formatTime(booking.scheduled_time)}` : ''],
            ]}
          />
          <TherapistPicker
            label="New therapist"
            isRequired
            exclude={currentTherapistId(booking)}
            value={form.values.psychologist_id}
            onChange={(id) => form.setValue('psychologist_id', id)}
            error={form.errors.psychologist_id}
          />
          <Input
            label="Length (minutes)"
            type="number"
            min={15}
            max={180}
            step={5}
            placeholder="Keep the length"
            {...form.field('duration')}
          />

          <Switch
            isSelected={form.values.change_time}
            onChange={(on) => form.setValues({ change_time: on, date: '', time: '' })}
          >
            Change the date and time
          </Switch>
          {form.values.change_time ? (
            <FormSection>
              <DateField
                label="New date"
                isRequired
                min={todayYmd()}
                value={form.values.date}
                onChange={(d) => form.setValues({ date: d, time: '' })}
                error={form.errors.date}
              />
              {form.values.date ? (
                <TimeSelects label="New time" isRequired value={form.values.time} onChange={(t) => form.setValue('time', t)} error={form.errors.time} />
              ) : null}
              {form.values.date && form.values.time ? (
                <p className="text-caption-1-regular text-text-secondary">
                  {longDate(form.values.date)} at {time12(form.values.time)}
                </p>
              ) : null}
            </FormSection>
          ) : (
            <p className="-mt-2 text-caption-1-regular text-text-secondary">
              Keeps {booking ? `${formatDate(booking.scheduled_date)} at ${formatTime(booking.scheduled_time)}` : 'the current time'}.
            </p>
          )}

          <Switch isSelected={form.values.update_payment} onChange={(on) => form.setValue('update_payment', on)}>
            Record an additional payment
          </Switch>
          {form.values.update_payment ? (
            <FormSection>
              <Input label="Additional amount collected (₹)" inputMode="decimal" placeholder="e.g. 500" {...form.field('fee_amount')} />
              <SelectField
                label="Payment method"
                options={TRANSFER_FEE_METHODS}
                value={form.values.fee_method}
                onChange={(v) => form.setValue('fee_method', v)}
              />
              <UploadField
                label="Payment screenshot"
                isRequired={Boolean(form.values.fee_amount)}
                bucket="manual-bookings"
                accept="image/*,.pdf"
                buttonLabel="Upload screenshot"
                value={form.values.fee_receipt}
                onChange={(f) => form.setValue('fee_receipt', f)}
                onUploadingChange={setUploading}
                error={form.errors.fee_receipt}
              />
            </FormSection>
          ) : null}
        </>
      )}
    </FormDrawer>
  );
}
