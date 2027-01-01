/**
 * Who could take this booking, and who is free at its time (1 Jan 2027 design; Figma
 * 11001:10342). koott-b has no "free at" read, so the answer comes as cheaply as it honestly
 * can: one read of GET /public/psychologists/order says each therapist's first free start,
 * which settles most of them (it is this time: free; it is later: not free). Only those
 * whose first free start is earlier are asked for that one day, a few at a time, and only
 * until enough are found; "Show more" goes on from there.
 */

import { isBookable } from '@/lib/notBookable';
import { IST, addDays, dayKey, fetchSlots, isPsychiatristRecord } from '@/lib/sessionSlots';
import { readType } from '../constants';
import { clinicName } from '../sessionWords';

/** Day reads side by side, and how many free therapists are enough for one look. */
export const READ_AT_ONCE = 4;
export const ENOUGH = 8;
/** koott-b looks this many days ahead for a first free start (utils/therapistListing WINDOW_DAYS). */
const WINDOW_DAYS = 21;

const at = (iso) => new Date(iso).getTime();
const meetsInPerson = (t) => (Array.isArray(t?.session_modes) ? t.session_modes : [])
  .some((m) => ['offline', 'in_person', 'in-person'].includes(String(m).toLowerCase()));
const placeOf = (t) => (t?.city ? String(t.city).trim().toLowerCase() : clinicName(t?.office_address).toLowerCase());

/** The others this booking could be with: taking bookings, of the same profession, and at the same place when it is in person. In koott-b's order. */
export function othersFor(list, therapist, place, order) {
  const rank = (t) => order?.rank?.get(String(t.id)) ?? Number.MAX_SAFE_INTEGER;
  return (Array.isArray(list) ? list : [])
    .filter((t) => String(t.id) !== String(therapist.id) && isBookable(t) && isPsychiatristRecord(t) === isPsychiatristRecord(therapist)
      && (place !== 'in_person' || (meetsInPerson(t) && placeOf(t) === placeOf(therapist))))
    .sort((a, b) => rank(a) - rank(b));
}

/**
 * What the one order read says of a therapist at this time: 'yes', 'no', or 'ask' (their day
 * has to be read). The first free start is for a 50-minute session (15 minutes with a
 * psychiatrist), so it says nothing of another length.
 */
export function freeFromOrder(id, { slot, slotKind, order, now = Date.now() }) {
  if (!order || !['individual', 'psychiatry_15'].includes(slotKind)) return 'ask';
  const key = String(id);
  if (!order.nextAt.has(key)) return 'ask';
  const first = order.nextAt.get(key);
  const day = dayKey(slot.startsAt, IST);
  const today = dayKey(now, IST);
  if (!first) return day < addDays(today, WINDOW_DAYS) ? 'no' : 'ask';
  if (at(first) === at(slot.startsAt)) return 'yes';
  if (at(first) > at(slot.startsAt)) return 'no';
  // Their only free start that day is the earlier one.
  if (dayKey(first, IST) === day && order.slotsOnDay?.get(key) === 1) return 'no';
  const flags = order.availability?.get(key);
  if (flags && ((day === today && flags.today === false) || (day === addDays(today, 1) && flags.tomorrow === false))) return 'no';
  return 'ask';
}

/** Whether a session of this length starts then with this therapist: one read, of that day. Throws when it cannot be read. */
export async function isFreeThen(id, slot, slotKind) {
  const day = dayKey(slot.startsAt, IST);
  const map = await fetchSlots(id, day, day, slotKind, IST);
  return (map[day] || []).some((s) => at(s.startsAt) === at(slot.startsAt));
}

/**
 * Goes through `ids` in order and returns those free then, with where it stopped:
 * { free, next } (`next` === ids.length: all were looked at). One that cannot be read is
 * left out. `known` keeps every answer, so that nobody is asked about twice.
 */
export async function findFree(ids, from, { slot, slotKind, order, known, stopped = () => false }) {
  const free = [];
  let next = from;
  while (next < ids.length && free.length < ENOUGH && !stopped()) {
    const group = [];
    let asking = 0;
    while (next < ids.length && asking < READ_AT_ONCE && free.length + group.length < ENOUGH) {
      const id = ids[next];
      next += 1;
      const said = known.has(id) ? (known.get(id) ? 'yes' : 'no') : freeFromOrder(id, { slot, slotKind, order });
      if (said === 'yes') group.push(Promise.resolve(id));
      if (said === 'ask') {
        asking += 1;
        group.push(isFreeThen(id, slot, slotKind)
          .then((yes) => { known.set(id, yes); return yes ? id : null; })
          .catch(() => null));
      }
    }
    free.push(...(await Promise.all(group)).filter(Boolean)); // eslint-disable-line no-await-in-loop
  }
  return { free, next };
}

const isChildPlan = (p) => /^cs_/.test(p?.package_type || '');
/** The new therapist's own plan for the same kind of session and as many of them, or null. */
export function samePlan(packages, plan) {
  if (!plan) return null;
  const want = readType(plan);
  const same = (p) => {
    const t = readType(p);
    return t.kind === want.kind && t.sessions === want.sessions && isChildPlan(p) === isChildPlan(plan)
      && (!isChildPlan(plan) || t.sessions > 1 || p.package_type === plan.package_type);
  };
  return (packages || []).find((p) => same(p) && p.package_type === plan.package_type) || (packages || []).find(same) || null;
}
