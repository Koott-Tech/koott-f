'use client';

import { useMemo } from 'react';
import { SegmentedControl, SegmentedControlItem } from '@/components/board/base/segmented-control/segmented-control';
import { toast } from '@/components/board/base/toast/toast';
import { Label } from '@/components/board/base/input/label';
import { FormDrawer } from '@/components/admin/kit';
import { adminApi } from '@/lib/api/staff';
import FreeTimes, { clearFreeTimesCache, kindForPackageType } from './FreeTimes';
import { DateField, SummaryCard, TimeSelects } from './fields';
import { MINUTES_5, bookNextDuration, longDate, one, personName, time12, todayYmd, withSeconds } from './formUtils';

const DURATIONS = [30, 45, 50, 60, 80, 90];

/**
 * The free times for the next session of a package at the length chosen: the package's own
 * at its own length; at another one, couple starts from 80 minutes up, else the package's.
 */
export function bookNextGrid(session, duration) {
  const own = kindForPackageType(session?.package?.package_type, session?.session_type);
  return duration >= 80 && duration !== bookNextDuration(session) ? 'couple' : own;
}

/** Who and which package a book-next form is for (a booking or a packages-view row). */
export function bookNextTarget(session) {
  const pkg = session?.package || {};
  const total = pkg.total_sessions ?? pkg.session_count ?? 0;
  const completed = pkg.completed_sessions ?? 0;
  const rawType = (pkg.package_type || 'Package').replace(/_\d+$/, '') || 'Package';
  const typeLabel = (rawType === 'multi_session' || rawType === 'multisession' ? 'Package' : rawType).replace(/^\w/, (c) => c.toUpperCase());
  const client = one(session?.client);
  const therapist = one(session?.psychologist);
  return {
    clientId: session?.client_id ?? client?.id ?? null,
    packageId: session?.package_id ?? pkg.id ?? null,
    packageGroupId: session?.package_group_id || null,
    psychologistId: session?.psychologist_id ?? therapist?.id ?? null,
    clientName: client ? personName(client) || client.child_name || '—' : session?.client_full_name || '—',
    therapistName: therapist ? personName(therapist) || '—' : session?.therapist_name || '—',
    packageType: pkg.package_type,
    progress: `${typeLabel}: ${completed}/${total} done, ${pkg.remaining_sessions ?? Math.max(total - completed, 0)} left`,
  };
}

/**
 * Book the next session of a package (was AdminBookNextPackageSessionModal):
 * same client and therapist; a date, a time from the therapist's free times
 * (or a custom one) and the length.
 */
export default function BookNextForm({ isOpen, booking, onClose, actions }) {
  const target = bookNextTarget(booking);
  const initialValues = useMemo(
    () => ({ date: '', time: '', duration: String(bookNextDuration(booking)) }),
    [booking],
  );

  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Book next session"
      description="Package: same client and therapist."
      initialValues={initialValues}
      validate={(v) => ({
        date: v.date ? null : 'Pick a date.',
        time: v.time ? null : 'Pick a time.',
      })}
      onSubmit={async (values) => {
        if (!target.clientId || !target.packageId) throw new Error('This booking has no client or package to book from.');
        const res = await adminApi.bookPackageNextSession({
          client_id: target.clientId,
          package_id: target.packageId,
          package_group_id: target.packageGroupId,
          scheduled_date: values.date,
          scheduled_time: withSeconds(values.time),
          duration_minutes: Number(values.duration),
        });
        if (res && res.success === false) throw new Error(res.message || res.error || 'Couldn’t book the session.');
        return res;
      }}
      onSaved={() => {
        clearFreeTimesCache();
        toast.success('Next session booked.');
        actions.bookedNext(booking);
      }}
      submitLabel="Book next session"
      pendingLabel="Booking…"
    >
      {(form) => {
        const duration = Number(form.values.duration);
        const kind = bookNextGrid(booking, duration);
        // A package of 15 or 120 minutes has its own length to choose, beside the usual ones.
        const durations = [...new Set([...DURATIONS, bookNextDuration(booking)])].sort((a, b) => a - b);
        return (
          <>
            <SummaryCard
              rows={[
                ['Client', target.clientName],
                ['Therapist', target.therapistName],
                ['Package', target.progress],
              ]}
            />
            <DateField
              label="Date"
              isRequired
              min={todayYmd()}
              value={form.values.date}
              onChange={(d) => form.setValues({ date: d, time: '' })}
              error={form.errors.date}
            />
            <div className="flex flex-col gap-1">
              <Label>Length (minutes)</Label>
              <SegmentedControl
                aria-label="Length in minutes"
                className="self-start"
                selectedKeys={[form.values.duration]}
                onSelectionChange={(keys) => {
                  const k = [...keys][0];
                  if (k) form.setValue('duration', String(k));
                }}
              >
                {durations.map((d) => (
                  <SegmentedControlItem key={d} id={String(d)}>
                    {d}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
            </div>
            {form.values.date ? (
              <FreeTimes
                psychologistId={target.psychologistId}
                date={form.values.date}
                kind={kind}
                value={form.values.time}
                onChange={(t) => form.setValue('time', t)}
                error={form.errors.time}
              >
                <TimeSelects label="Custom time" minutes={MINUTES_5} value={form.values.time} onChange={(t) => form.setValue('time', t)} />
              </FreeTimes>
            ) : null}
            {form.values.date && form.values.time ? (
              <p className="text-caption-1-regular text-text-secondary">
                {longDate(form.values.date)}, {time12(form.values.time)} · {duration} min
              </p>
            ) : null}
          </>
        );
      }}
    </FormDrawer>
  );
}
