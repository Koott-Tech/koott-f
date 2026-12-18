// Blocking a therapist's time on their behalf, as the panel the old
// BlockedTimeModal showed (components/staff/TherapistTimeBlocking.jsx): a specific
// date, or every week for the next six months; within either the whole day,
// a range, or individual hours. The hours on offer come from the therapist's
// working hours (GET blocking-options); several weekdays offer only the
// hours common to all of them.
import { istToday } from './therapistFormat';

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const dayOfWeekOf = (ymd) => (ymd ? new Date(`${ymd}T12:00:00`).getDay() : null);

export const prettyDate = (ymd) => {
  if (!ymd) return '';
  const d = new Date(`${String(ymd).slice(0, 10)}T12:00:00`);
  return Number.isNaN(d.getTime())
    ? String(ymd)
    : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
};

export const labelFor = (value) => {
  const [h, m] = String(value).split(':').map(Number);
  return `${h % 12 || 12}:${String(m || 0).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

/** "09:00" + one hour, for showing a range as the therapist reads it. */
export const endLabelFor = (value) => {
  const [h, m] = String(value).split(':').map(Number);
  return labelFor(`${String((h + 1) % 24).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}`);
};

/** What a saved block covers, in one line. */
export function describeBlock(block) {
  if (block?.block_entire_day) return 'Whole day';
  const slots = block?.time_slots || [];
  if (slots.length === 0) return 'Whole day';
  const sorted = [...slots].sort();
  const contiguous = sorted.every((s, i) => {
    if (i === 0) return true;
    const prev = Number(sorted[i - 1].split(':')[0]);
    return Number(s.split(':')[0]) === prev + 1;
  });
  if (contiguous && sorted.length > 1) return `${labelFor(sorted[0])} – ${endLabelFor(sorted[sorted.length - 1])}`;
  return sorted.map(labelFor).join(', ');
}

export const blockFormValues = () => ({
  mode: 'date',
  date: istToday(),
  days: [],
  coverage: 'whole',
  rangeStart: '',
  rangeEnd: '',
  slots: [],
});

/** The weekdays the current choice covers. */
export function activeDaysOf(v) {
  if (v.mode === 'date') {
    const d = dayOfWeekOf(v.date);
    return d == null ? [] : [d];
  }
  return [...(v.days || [])];
}

/** Hours on offer: those worked on every chosen day ([{ value, label }]). */
export function availableSlotsFor(options, activeDays) {
  if (!options?.days || !activeDays.length) return [];
  const lists = activeDays.map((d) => options.days[d]?.slots || []);
  if (lists.some((l) => l.length === 0)) return [];
  const [first, ...rest] = lists;
  return first.filter((slot) => rest.every((l) => l.some((s) => s.value === slot.value)));
}

/** The hours the choice resolves to (picks the day no longer offers are dropped). */
export function chosenSlotsFor(v, available) {
  const values = available.map((s) => s.value);
  if (v.coverage === 'whole') return [];
  if (v.coverage === 'slots') return (v.slots || []).filter((s) => values.includes(s)).sort();
  const from = values.indexOf(v.rangeStart);
  const to = values.indexOf(v.rangeEnd);
  if (from < 0 || to < 0 || to < from) return [];
  return values.slice(from, to + 1);
}

/** { field: message } for the form, as the old panel's checks. */
export function validateBlock(v, options) {
  const available = availableSlotsFor(options, activeDaysOf(v));
  if (v.mode === 'date') {
    if (!v.date) return { date: 'Choose a date.' };
    if (v.date < istToday()) return { date: 'That date has already passed.' };
  } else if (!v.days?.length) {
    return { days: 'Choose at least one day of the week.' };
  }
  if (v.coverage === 'whole') return {};
  if (!available.length) return { coverage: 'They have no working hours on that day, so there is nothing to block.' };
  if (v.coverage === 'range' && (!available.some((s) => s.value === v.rangeStart) || !available.some((s) => s.value === v.rangeEnd))) {
    return { range: 'Choose both a start and an end.' };
  }
  if (!chosenSlotsFor(v, available).length) return { coverage: 'Choose at least one time slot, or block the whole day.' };
  return {};
}

/** The POST bodies: one for a date, one per weekday for weekly blocks. */
export function blockRequests(v, options) {
  const available = availableSlotsFor(options, activeDaysOf(v));
  const whole = v.coverage === 'whole';
  const base = { block_entire_day: whole, time_slots: whole ? null : chosenSlotsFor(v, available) };
  if (v.mode === 'date') return [{ kind: 'date', body: { ...base, date: v.date } }];
  return [...v.days].sort().map((day) => ({ kind: 'weekly', body: { ...base, day_of_week: day } }));
}

/** The success line after saving. */
export function blockSavedMessage(v, unsynced, calendarConnected = true) {
  const what =
    v.mode === 'date'
      ? `${prettyDate(v.date)} is blocked`
      : `${[...v.days].sort().map((d) => WEEKDAYS[d]).join(', ')} blocked for the next six months`;
  return unsynced > 0 && calendarConnected
    ? `${what}. It did not reach Google Calendar — reconnect it to mirror blocks there.`
    : `${what}.`;
}
