'use client';

/**
 * The free starts the TimePicker draws (story 5.2), for one therapist and one kind of
 * session, in one zone: the fortnight strip, the month behind "More dates", the day
 * shown and the time picked. The same reads as Booking (lib/sessionSlots
 * fetchSlots: koott-b's IST slots, each keeping its IST `date` and `time` for the
 * request) and the same strip rules (useBookingFlow), without Booking's draft, plan or
 * payment parts. `forget(slot)` takes a time out (someone else got it) and reads the
 * free times again; `nearest(slot)` is the free time closest to it (B4).
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { nearestFreeSlot } from '@/lib/bookingDraft';
import { addDays, dayKey, earliestSlots, fetchSlots, fromYmd, ymd } from '@/lib/sessionSlots';

const monthOf = (key) => { const d = fromYmd(key); return new Date(d.getFullYear(), d.getMonth(), 1); };
const without = (map, lost) => (lost.length ? Object.fromEntries(
  Object.entries(map).map(([k, list]) => [k, list.filter((s) => !lost.includes(new Date(s.startsAt).getTime()))]),
) : map);

export function useSessionSlots({ psychologistId, kind, tz }) {
  const todayKey = dayKey(new Date().toISOString(), tz);
  const [reload, setReload] = useState(0);
  const [lost, setLost] = useState([]); // starts someone else got meanwhile
  const [pickedDay, setPickedDay] = useState(null);
  const [pickedMonth, setPickedMonth] = useState(null);
  const [slot, setSlot] = useState(null);

  // The strip (today and the 13 days after it) and the visible month, in the zone. A
  // read is current when its key matches; until then it is busy (no setState in the
  // effect itself).
  const soonKey = `${psychologistId}|${kind}|${tz}|${todayKey}|${reload}`;
  const [soon, setSoon] = useState({ key: '', map: {}, err: false });
  useEffect(() => {
    if (!psychologistId) return undefined;
    let off = false;
    fetchSlots(psychologistId, todayKey, addDays(todayKey, 13), kind, tz)
      .then((map) => { if (!off) setSoon({ key: soonKey, map, err: false }); })
      .catch(() => { if (!off) setSoon({ key: soonKey, map: {}, err: true }); });
    return () => { off = true; };
  }, [soonKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const soonBusy = soon.key !== soonKey;
  const soonMap = useMemo(() => without(soonBusy ? {} : soon.map, lost), [soon, soonBusy, lost]);

  // No day picked yet: the soonest day with a free time, else today (as Booking).
  const firstDay = useMemo(() => {
    if (soonBusy) return null;
    const first = earliestSlots(soonMap, 1, new Date().toISOString())[0];
    return first ? dayKey(first.startsAt, tz) : todayKey;
  }, [soonBusy, soonMap, tz, todayKey]);
  const day = pickedDay || firstDay;
  const month = pickedMonth || monthOf(day || todayKey);

  const keyOf = useCallback((m) => `${psychologistId}|${kind}|${tz}|${ymd(m)}|${reload}`, [psychologistId, kind, tz, reload]);
  const monthKey = keyOf(month);
  // Every month read is kept: a day picked in one stays as it is while another is looked through.
  const [months, setMonths] = useState({});
  useEffect(() => {
    if (!psychologistId) return undefined;
    let off = false;
    fetchSlots(psychologistId, ymd(month), ymd(new Date(month.getFullYear(), month.getMonth() + 1, 0)), kind, tz)
      .then((map) => { if (!off) setMonths((m) => ({ ...m, [monthKey]: { map, err: false } })); })
      .catch(() => { if (!off) setMonths((m) => ({ ...m, [monthKey]: { map: {}, err: true } })); });
    return () => { off = true; };
  }, [monthKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const daysBusy = !months[monthKey];
  const openDays = useMemo(() => without(months[monthKey]?.map || {}, lost), [months, monthKey, lost]);

  const freeOn = useCallback(
    (key) => soonMap[key] || without(months[keyOf(monthOf(key))]?.map || {}, lost)[key] || [],
    [soonMap, months, keyOf, lost],
  );
  const stripDays = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(todayKey, i)), [todayKey]);
  const dayBusy = Boolean(day) && !stripDays.includes(day) && !months[keyOf(monthOf(day))];
  const showDay = useCallback((key) => {
    setPickedDay(key);
    setPickedMonth(monthOf(key));
  }, []);
  const choose = useCallback((x) => { if (x) { setSlot(x); setPickedDay(dayKey(x.startsAt, tz)); } }, [tz]);

  /** Someone else took `x`: drop it, read the free times again. */
  const forget = useCallback((x) => {
    if (!x) return;
    setLost((l) => [...l, new Date(x.startsAt).getTime()]);
    setSlot(null);
    setReload((n) => n + 1);
  }, []);

  const nearest = useCallback((x) => (x ? nearestFreeSlot({ ...openDays, ...soonMap }, x.startsAt, tz) : null), [openDays, soonMap, tz]);

  return {
    todayKey,
    stripDays,
    stripBusy: soonBusy,
    freeOn,
    day,
    dayBusy,
    showDay,
    month,
    moveMonth: (d) => setPickedMonth(new Date(month.getFullYear(), month.getMonth() + d, 1)),
    openDays,
    daysBusy,
    daysErr: Boolean(months[monthKey]?.err),
    soonErr: !soonBusy && soon.err,
    retry: () => setReload((n) => n + 1),
    slot,
    choose,
    forget,
    nearest,
    busy: soonBusy || daysBusy,
  };
}

export default useSessionSlots;
