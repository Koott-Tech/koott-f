'use client';

import { useEffect, useState } from 'react';
import { Checkbox } from '@/components/board/base/checkbox/checkbox';
import { SegmentedControl, SegmentedControlItem } from '@/components/board/base/segmented-control/segmented-control';
import { toast } from '@/components/board/base/toast/toast';
import { Label } from '@/components/board/base/input/label';
import { FormDrawer } from '@/components/admin/kit';
import { adminApi } from '@/lib/api/staff';
import { staffLength } from '@/lib/sessionLengths';
import { loadBooking } from '../BookingDrawer';
import { formatDate, formatTime, statusChip } from '../bookingFormat';
import { clearFreeTimesCache } from './FreeTimes';
import StaffTime from './StaffTime';
import { DateField, SummaryCard, TimeSelects } from './fields';
import { MINUTES_5, bookNextDuration, lengthToSend, longDate, one, personName, time12, withSeconds } from './formUtils';

const MAYBE_SPLIT = 'PACKAGE_MAYBE_SPLIT';
const DURATIONS = [30, 45, 50, 60, 80, 90];

/**
 * Who and which package a book-next form is for (a booking, or with `ofPackage` a packages-view
 * row). A package that staff sold without a plan has no packageId: `sessionId`, one of its
 * sessions, names it.
 */
export function bookNextTarget(session, ofPackage = false) {
  const pkg = session?.package || {};
  const total = pkg.total_sessions ?? pkg.session_count ?? session?.session_count ?? 0;
  const completed = pkg.completed_sessions ?? 0;
  const rawType = (pkg.package_type || 'Package').replace(/_\d+$/, '') || 'Package';
  const typeLabel = (['multi_session', 'multisession', 'grouped'].includes(rawType) ? 'Package' : rawType).replace(/^\w/, (c) => c.toUpperCase());
  const client = one(session?.client);
  const therapist = one(session?.psychologist);
  return {
    clientId: session?.client_id ?? client?.id ?? null,
    packageId: session?.package_id ?? pkg.id ?? null,
    packageGroupId: session?.package_group_id || null,
    sessionId: (ofPackage ? session?.session_id : session?.id) ?? null,
    psychologistId: session?.psychologist_id ?? therapist?.id ?? null,
    clientName: client ? personName(client) || client.child_name || '—' : session?.client_full_name || '—',
    therapistName: therapist ? personName(therapist) || '—' : session?.therapist_name || '—',
    packageType: pkg.package_type,
    progress: session?.package || !total
      ? `${typeLabel}: ${completed}/${total} done, ${pkg.remaining_sessions ?? Math.max(total - completed, 0)} left`
      : `${total} sessions${session.package_session_number ? `, this is number ${session.package_session_number}` : ''}`,
  };
}

// '' for the length: the package's own, whichever it turns out to be.
const EMPTY = { date: '', time: '', duration: '', separate: false };

/**
 * A session with the length of the next one of its package (koott-b's `next_session_minutes`,
 * read with the session when the row it was opened from has none), and whether that read is
 * still on its way. A failed read, or a koott-b that does not say it, leaves the row as it is.
 */
function useNextLength(isOpen, booking, ofPackage) {
  const [read, setRead] = useState({ id: null, minutes: null });
  const id = !ofPackage && booking?.next_session_minutes === undefined ? booking?.id ?? null : null;
  useEffect(() => {
    if (!isOpen || !id) return undefined;
    let live = true;
    loadBooking(id)
      .then((session) => session.next_session_minutes, () => null)
      .then((minutes) => { if (live) setRead({ id, minutes }); });
    return () => { live = false; };
  }, [isOpen, id]);
  if (!id) return { row: booking, reading: false };
  return read.id === id
    ? { row: { ...booking, next_session_minutes: read.minutes }, reading: false }
    : { row: booking, reading: true };
}

/**
 * koott-b's question before it books from an old session that says nothing about its package: the
 * client has more such sessions (`others`), and they may be one package or several.
 */
function SeparatePackage({ others, isSelected, onChange }) {
  return (
    <div className="flex flex-col gap-2">
      {others.length ? (
        <div className="flex flex-col gap-1">
          <Label>The other sessions</Label>
          <ul className="flex flex-col gap-0.5 text-body-regular text-text-primary">
            {others.map((s) => (
              <li key={s.session_id}>{formatDate(s.scheduled_date)}, {formatTime(s.scheduled_time)} · {statusChip(s).label}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <Checkbox isSelected={isSelected} onChange={onChange}>This is a package of its own</Checkbox>
    </div>
  );
}

/**
 * Book the next session of a package (was AdminBookNextPackageSessionModal):
 * same client and therapist; a date, a time from the therapist's free times
 * (or a custom one) and the length. `booking` is a session of the package, or with
 * `ofPackage` a row of the packages view: they say different things about the length.
 */
export default function BookNextForm({ isOpen, booking, ofPackage = false, onClose, actions }) {
  const target = bookNextTarget(booking, ofPackage);
  const [asked, setAsked] = useState({ of: null, others: [] });
  const { row, reading } = useNextLength(isOpen, booking, ofPackage);
  const starting = bookNextDuration(row, ofPackage);
  const lengthOf = (values) => values.duration || String(starting);

  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Book next session"
      description="Package: same client and therapist."
      initialValues={EMPTY}
      validate={(v) => ({
        date: v.date ? null : 'Pick a date.',
        time: v.time ? null : 'Pick a time.',
      })}
      onSubmit={async (values) => {
        if (!target.packageId && !target.sessionId) throw new Error('This booking has no client or package to book from.');
        const res = await adminApi.bookPackageNextSession({
          ...(target.packageId
            ? { client_id: target.clientId, package_id: target.packageId, package_group_id: target.packageGroupId }
            : { session_id: target.sessionId, separate_package: values.separate || undefined }),
          scheduled_date: values.date,
          scheduled_time: withSeconds(values.time),
          duration_minutes: lengthToSend(booking, lengthOf(values), starting),
        }).catch((error) => {
          if (error?.code === MAYBE_SPLIT) setAsked({ of: target.sessionId, others: error.body?.other_sessions ?? [] });
          actions.refused?.(booking, error);
          throw error;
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
        const { minutes: duration, type: kind } = staffLength(booking, lengthOf(form.values));
        // A package of 15 or 120 minutes has its own length to choose, beside the usual ones.
        const durations = [...new Set([...DURATIONS, starting])].sort((a, b) => a - b);
        return (
          <>
            <SummaryCard
              rows={[
                ['Client', target.clientName],
                ['Therapist', target.therapistName],
                ['Package', target.progress],
              ]}
            />
            {asked.of === target.sessionId && (form.error?.code === MAYBE_SPLIT || form.values.separate) ? (
              <SeparatePackage others={asked.others} isSelected={form.values.separate} onChange={(on) => form.setValue('separate', on)} />
            ) : null}
            <DateField
              label="Date"
              isRequired
              // No earliest day: staff also book it after it took place.
              value={form.values.date}
              onChange={(d) => form.setValues({ date: d, time: '' })}
              error={form.errors.date}
            />
            <div className="flex flex-col gap-1">
              <Label>Length (minutes)</Label>
              <SegmentedControl
                aria-label="Length in minutes"
                className="self-start"
                selectedKeys={[lengthOf(form.values)]}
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
            {form.values.date && reading ? (
              <p className="text-caption-1-regular text-text-tertiary" role="status">Loading free times…</p>
            ) : null}
            {form.values.date && !reading ? (
              <StaffTime
                psychologistId={target.psychologistId}
                date={form.values.date}
                kind={kind}
                value={form.values.time}
                onChange={(t) => form.setValue('time', t)}
                error={form.errors.time}
              >
                <TimeSelects label="Custom time" minutes={MINUTES_5} value={form.values.time} onChange={(t) => form.setValue('time', t)} />
              </StaffTime>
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
