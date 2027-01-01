'use client';

/**
 * "Change therapist" (1 Jan 2027 design; Figma 11001:10342), from the pencil by the name on
 * Review: those free at the time already chosen first, then everyone. A tap is the answer;
 * the therapist booked now comes first and, tapped, goes back to Review.
 *
 *   onPick(therapist)  resolves to '' once the booking is with them, else to what to say here
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { TherapistPickList } from '@/components/composites/TherapistPickList';
import { VOICE_PLACEHOLDER } from '@/components/composites/TherapistCard';
import { Button } from '@/components/primitives/Button';
import { inr } from '@/lib/format';
import { loadBookingTherapists } from '@/lib/bookingData';
import { pickLine, toListCard } from '@/lib/therapistCards';
import { fetchTherapistOrder } from '@/lib/therapistOrder';
import { timeLabel } from '@/lib/sessionSlots';
import { findFree, othersFor } from './whoIsFree';
import look from '../look/Look.module.css';
import s from './ChangeTherapist.module.css';

const COULD_NOT = 'We could not load the therapists just now.';

export function ChangeTherapist({ therapist, slot, slotKind, kind, tz, place, onPick, onBack }) {
  const [tab, setTab] = useState('free');
  const [read, setRead] = useState(null); // { others, order }
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const [free, setFree] = useState({ ids: [], next: 0, busy: true });
  const [picking, setPicking] = useState(null);
  const [problem, setProblem] = useState('');
  const known = useRef(new Map());
  const heading = useRef(null);
  const gone = useRef(false);

  useEffect(() => {
    gone.current = false;
    heading.current?.focus({ preventScroll: true });
    try { window.scrollTo({ top: 0, behavior: 'instant' }); } catch (_) { /* old browsers */ }
    return () => { gone.current = true; };
  }, []);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !e.defaultPrevented) onBack(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onBack]);

  const lookFor = async ({ others, order }, from, had) => {
    setFree({ ids: had, next: from, busy: true });
    const found = await findFree(others.map((t) => String(t.id)), from, {
      slot, slotKind, order, known: known.current, stopped: () => gone.current,
    });
    if (!gone.current) setFree({ ids: [...had, ...found.free], next: found.next, busy: false });
  };

  useEffect(() => {
    let off = false;
    setFailed(false);
    (async () => {
      try {
        const [list, order] = await Promise.all([loadBookingTherapists(), fetchTherapistOrder('default')]);
        if (off) return;
        const answer = { others: othersFor(list, therapist, place, order), order };
        setRead(answer);
        await lookFor(answer, 0, []);
      } catch (_) {
        if (!off) setFailed(true);
      }
    })();
    return () => { off = true; };
  }, [tries]); // eslint-disable-line react-hooks/exhaustive-deps

  const items = useMemo(() => {
    const freeIds = new Set(free.ids);
    const others = read?.others || [];
    return [therapist, ...(tab === 'free' ? others.filter((t) => freeIds.has(String(t.id))) : others)].map((t) => {
      const card = toListCard(t);
      const mine = t === therapist;
      return {
        id: String(t.id), name: card.name, role: card.role, line: pickLine(card), photo: card.photo,
        voice: card.voice || VOICE_PLACEHOLDER,
        // The list knows what an individual session costs, and nothing of other kinds.
        right: kind === 'individual' && card.price > 0 ? inr(card.price) : '', rightSub: 'a session',
        selected: picking ? picking === String(t.id) : mine,
        therapist: t,
      };
    });
  }, [therapist, read, free.ids, tab, kind, picking]);

  const pick = async (item) => {
    if (picking) return;
    if (item.id === String(therapist.id)) { onBack(); return; }
    setPicking(item.id);
    setProblem('');
    const said = await onPick(item.therapist);
    if (gone.current || !said) return;
    setPicking(null);
    setProblem(said);
  };

  const more = tab === 'free' && read && !free.busy && free.next < read.others.length;
  const busy = !failed && (!read || (tab === 'free' && free.busy));
  const nobody = !busy && !failed && !more && items.length === 1;
  return (
    <div className={s.page} data-change-therapist="" aria-busy={Boolean(picking) || undefined}>
      <h1 ref={heading} tabIndex={-1} className={s.title}>Change therapist</h1>
      <p className={s.text}>Your time and plan stay the same.</p>
      {problem ? <p className={s.problem} role="alert">{problem}</p> : null}
      <TherapistPickList
        className={s.list} items={items} onPick={pick} busy={busy}
        tabs={[{ id: 'free', label: `Free at ${timeLabel(slot.startsAt, tz)}` }, { id: 'all', label: 'Everyone' }]}
        tab={tab} onTab={setTab}
      />
      {nobody && tab === 'free' ? <p className={s.note}>Nobody else is free at {timeLabel(slot.startsAt, tz)}.</p> : null}
      {failed ? (
        <p className={s.note} role="alert">{COULD_NOT} <Button kind="ghost" size="sm" onPress={() => setTries((n) => n + 1)}>Try again</Button></p>
      ) : null}
      {more ? <Button kind="quiet" size="lg" fullWidth className={look.quiet} onPress={() => lookFor(read, free.next, free.ids)}>Show more</Button> : null}
    </div>
  );
}

export default ChangeTherapist;
