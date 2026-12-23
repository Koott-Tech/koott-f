'use client';

import { useMemo, useState } from 'react';
import { Input } from '@/components/board/base/input/input';
import { FormDrawer } from '@/components/admin/kit';
import { adminApi } from '@/lib/api/staff';
import { clientName, formatDate, formatTime, statusChip, therapistName } from '../bookingFormat';
import FreeTimes, { clearFreeTimesCache, kindForPackageType } from './FreeTimes';
import { DateField, FEE_METHODS, FormSection, Notice, SelectField, SummaryCard, TimeSelects, UploadField } from './fields';
import { sessionChanged } from '@/lib/sessionEdit';
import ReloadSession from './ReloadSession';
import { durationLabel, endTime12, longDate, num, rescheduleDuration, time12, todayYmd, withSeconds } from './formUtils';

const isNoShow = (booking) =>
  ['no_show', 'noshow'].includes(String(booking?.status || booking?.session_status || '').toLowerCase());

/** Field errors for the reschedule form (the old modal's rules). */
export function validateReschedule(values, booking) {
  const errors = {};
  if (!values.date) errors.date = 'Pick a date.';
  if (!values.time) errors.time = 'Pick a time.';
  // The no-show fee is optional; once an amount is entered, its type and proof are needed.
  if (isNoShow(booking) && num(values.fee_amount) > 0) {
    if (!values.fee_method) errors.fee_method = 'Pick the payment type for the no-show fee.';
    if (!values.fee_receipt?.url) errors.fee_receipt = 'Upload the payment screenshot for the no-show fee.';
  }
  return errors;
}

/** The reschedule request body: PUT /admin/sessions/:id through adminApi.rescheduleSession. */
export function rescheduleBody(values, booking) {
  const fee = isNoShow(booking) && num(values.fee_amount) > 0;
  return {
    new_date: values.date,
    new_time: withSeconds(values.time),
    reason: 'Admin rescheduled',
    ...(booking?.status ? { status_was: booking.status } : {}), // refused when it is another by now
    ...(fee
      ? {
          noshow_fee_amount: num(values.fee_amount),
          noshow_fee_method: values.fee_method,
          noshow_fee_receipt_url: values.fee_receipt.url,
        }
      : {}),
  };
}

/**
 * Reschedule (was AdminRescheduleModal): a new date and time from the
 * therapist's free times (or a custom time), and for a no-show an optional
 * fee with its payment type and screenshot.
 */
export default function RescheduleForm({ isOpen, booking: opened, onClose, actions }) {
  const [reloaded, setReloaded] = useState(null); // loaded again after somebody else changed it
  const booking = reloaded?.of === opened ? { ...opened, ...reloaded.session } : opened;
  const [uploading, setUploading] = useState(false);
  const initialValues = useMemo(
    () => ({ date: '', time: '', fee_amount: '', fee_method: 'cash', fee_receipt: null }),
    [],
  );
  const duration = rescheduleDuration(booking);
  const noShow = isNoShow(booking);

  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Reschedule"
      description={booking ? `${clientName(booking) || 'Session'} · now ${formatDate(booking.scheduled_date)} at ${formatTime(booking.scheduled_time)}` : undefined}
      initialValues={initialValues}
      validate={(v) => validateReschedule(v, booking)}
      onSubmit={async (values) => {
        const res = await adminApi.rescheduleSession(booking.id, rescheduleBody(values, booking))
          .catch((error) => { actions.refused?.(booking, error); throw error; });
        if (!res?.success) throw new Error(res?.message || 'Couldn’t reschedule the session.');
        return res.data;
      }}
      onSaved={(updated) => {
        clearFreeTimesCache();
        actions.rescheduled(booking, updated);
      }}
      submitLabel="Reschedule"
      pendingLabel="Rescheduling…"
      isSubmitDisabled={uploading}
      submitDisabledLabel="Uploading…"
    >
      {(form) => (
        <>
          {sessionChanged(form.error) ? (
            <ReloadSession
              id={booking.id}
              onLoaded={(session) => {
                setReloaded({ of: opened, session });
                form.reset(form.values);
              }}
            />
          ) : null}
          <SummaryCard
            rows={[
              ['Client', clientName(booking)],
              ['Therapist', therapistName(booking)],
              ['Now', booking ? `${formatDate(booking.scheduled_date)} at ${formatTime(booking.scheduled_time)}` : ''],
              ...(booking && booking !== opened ? [['Status now', statusChip(booking).label]] : []),
            ]}
          />
          <DateField
            label="New date"
            isRequired
            min={todayYmd()}
            value={form.values.date}
            onChange={(d) => form.setValues({ date: d, time: '' })}
            error={form.errors.date}
          />
          {form.values.date ? (
            <FreeTimes
              label="New time"
              psychologistId={booking?.psychologist_id || booking?.psychologist?.id}
              date={form.values.date}
              kind={kindForPackageType(booking?.package?.package_type, booking?.session_type, duration)}
              excludeSessionId={booking?.id}
              value={form.values.time}
              onChange={(t) => form.setValue('time', t)}
              error={form.errors.time}
            >
              <TimeSelects label="Custom time" value={form.values.time} onChange={(t) => form.setValue('time', t)} />
            </FreeTimes>
          ) : null}
          <p className="text-caption-1-regular text-text-secondary">
            Session length: {durationLabel(duration)}
            {form.values.date && form.values.time
              ? ` · ${longDate(form.values.date)}, ${time12(form.values.time)} – ${endTime12(form.values.time, duration)}`
              : ''}
          </p>

          {noShow ? (
            <FormSection title="No-show fee (optional)">
              <Notice>
                This session was a no-show. If you’re charging for the new time, record the payment here; otherwise
                leave the amount empty.
              </Notice>
              <Input label="Amount (₹)" inputMode="decimal" placeholder="e.g. 500" {...form.field('fee_amount')} />
              <SelectField
                label="Payment type"
                options={FEE_METHODS}
                value={form.values.fee_method}
                onChange={(v) => form.setValue('fee_method', v)}
                error={form.errors.fee_method}
              />
              <UploadField
                label="Payment screenshot"
                bucket="manual-bookings"
                accept="image/*"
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
