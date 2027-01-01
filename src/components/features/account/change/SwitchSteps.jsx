'use client';

/**
 * Change therapist, after paying (1 Jan 2027 design; Figma 7.13 and 7.14):
 *
 *   SwitchList    who instead: those free at the session's own time first ("Free at 7:00
 *                 PM" / "Everyone"), each with only the difference in price
 *   SwitchReview  "Review and pay" when nothing is due: who, when, ₹0, Confirm change
 *
 * koott-b alone decides a switch (POST /clients/sessions/:id/switch-therapist): a single
 * session, a day or more ahead, at no more than was paid. What costs more is arranged by the
 * team (the late step); nothing can be paid here, so nothing asks to.
 */

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { publicApi } from '@/lib/api/public';
import { TherapistPickList } from '@/components/composites/TherapistPickList';
import { Button } from '@/components/primitives/Button';
import { SizedIcon } from '@/components/composites/SessionCard';
import { inr } from '@/lib/format';
import { isBookable } from '@/lib/notBookable';
import { dayKey, fetchSlots, timeLabel } from '@/lib/sessionSlots';
import { pickLine, toListCard } from '@/lib/therapistCards';
import { MainButton } from '../Screen';
import { firstNameOf } from '../sessionData';
import { initials, nameOf, photoOf, startOf } from '../shared';
import { whenText } from './ChangeSteps';
import { extraFor, paidFor, switchKindOf } from './changeRules';
import styles from './ChangeSheet.module.css';
import s from './SwitchSteps.module.css';

/** How many therapists' times are asked for at once. */
const AT_ONCE = 4;

/**
 * Who is free at `at`: { [id]: slot | null }, filling in as the answers come. One whose next
 * free time is later than it is not asked about; a read that fails leaves them out.
 */
function useFreeAt({ people, session, at, tz }) {
  const [free, setFree] = useState({});
  useEffect(() => {
    if (!people || !at) return undefined;
    let live = true;
    const time = at.getTime();
    const day = dayKey(at, tz);
    (async () => {
      let next = new Map();
      try {
        const order = await publicApi.therapists.order();
        next = new Map((order?.data?.order || []).map((o) => [String(o.id), o.nextAvailableAt]));
      } catch { /* then everyone is asked about */ }
      const left = people.filter((p) => {
        const first = next.get(String(p.id));
        return !(first && new Date(first).getTime() > time);
      });
      if (!live) return;
      const skipped = people.filter((p) => !left.includes(p));
      if (skipped.length) setFree((f) => ({ ...f, ...Object.fromEntries(skipped.map((p) => [p.id, null])) }));
      const ask = async () => {
        while (live && left.length) {
          const p = left.shift();
          let slot = null;
          try {
            const map = await fetchSlots(p.id, day, day, switchKindOf(session, p), tz);
            slot = (map[day] || []).find((x) => new Date(x.startsAt).getTime() === time) || null;
          } catch { /* left out; Everyone still has them */ }
          if (live) setFree((f) => ({ ...f, [p.id]: slot }));
        }
      };
      await Promise.all(Array.from({ length: AT_ONCE }, ask));
    })();
    return () => { live = false; };
  }, [people, session, at, tz]);
  return free;
}

const rightOf = (extra) => {
  if (extra == null) return {};
  if (extra > 0) return { right: `+ ${inr(extra)}`, rightSub: 'a session' };
  return { right: extra === 0 ? 'Same price' : 'No extra' };
};

/** `onPick(therapist, slot | null)`; `onDearer(therapist)`; `onKeep` for the one they have. */
export function SwitchList({ session, timeZone, onPick, onDearer, onKeep }) {
  const [people, setPeople] = useState(null);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('free');
  const at = useMemo(() => startOf(session), [session]);
  useEffect(() => {
    let on = true;
    publicApi.therapists.all()
      .then((r) => { if (on) setPeople((r?.data?.psychologists || r?.psychologists || []).filter(isBookable)); })
      .catch((e) => { if (on) { setErr(e?.message || 'Could not load therapists.'); setPeople([]); } });
    return () => { on = false; };
  }, []);

  const now = String(session.psychologist_id);
  const others = useMemo(() => people?.filter((p) => String(p.id) !== now) ?? null, [people, now]);
  const free = useFreeAt({ people: others, session, at, tz: timeZone });

  const current = useMemo(() => {
    const listed = people?.find((p) => String(p.id) === now);
    const who = session.psychologist;
    const card = listed ? toListCard(listed) : null;
    return {
      id: now,
      name: card?.name || nameOf(who) || 'Your therapist',
      role: card?.role || who?.designation,
      line: card ? pickLine(card) : '',
      photo: card?.photo || photoOf(who) || null,
      voice: card?.voice,
      right: 'Now',
      selected: true,
    };
  }, [people, now, session.psychologist]);

  const shown = (others || []).filter((p) => tab === 'all' || free[p.id]);
  const asking = !others || (tab === 'free' && others.some((p) => free[p.id] === undefined));
  const items = [current, ...shown.map((p) => {
    const card = toListCard(p);
    return { id: p.id, name: card.name, role: card.role, line: pickLine(card), photo: card.photo, voice: card.voice, ...rightOf(extraFor(session, p)) };
  })];
  const time = at ? timeLabel(at, timeZone) : '';

  const pick = (item) => {
    if (item.id === now) { onKeep(); return; }
    const p = others.find((x) => x.id === item.id);
    const therapist = { ...p, name: item.name };
    if (extraFor(session, p) > 0) onDearer(therapist);
    else onPick(therapist, free[p.id] || null);
  };

  return (
    <div className={s.switch} data-change-step="switch">
      {err ? <p className={styles.error} role="alert">{err}</p> : null}
      <TherapistPickList
        items={items}
        tabs={[{ id: 'free', label: `Free at ${time}` }, { id: 'all', label: 'Everyone' }]}
        tab={tab}
        onTab={setTab}
        onPick={pick}
        busy={asking}
      />
      {!asking && !err && !shown.length ? (
        <div className={s.nobody}>
          <p className={styles.muted}>{tab === 'free' ? `Nobody else is free at ${time}.` : 'No other therapists are available right now.'}</p>
          {tab === 'free' ? <Button kind="ghost" size="sm" onPress={() => setTab('all')}>See everyone</Button> : null}
        </div>
      ) : null}
    </div>
  );
}

function Face({ person, name, line, old = false }) {
  const photo = person?.photo || photoOf(person);
  return (
    <div className={`${s.face} ${old ? s.old : ''}`}>
      {photo
        ? <Image className={s.photo} src={photo} alt="" width={60} height={60} style={{ width: 60, height: 60 }} unoptimized />
        : <span className={`${s.photo} ${s.initials}`} aria-hidden="true">{initials(name)}</span>}
      <span className={s.name}>{name}</span>
      <span className={s.small}>{line}</span>
    </div>
  );
}

/** What changes, and that nothing is due. Drawn only where koott-b takes nothing. */
export function SwitchReview({ session, therapist, slot, timeZone, busy, error, onConfirm }) {
  const first = firstNameOf(therapist) || 'your new therapist';
  const was = startOf(session);
  const at = new Date(slot.startsAt);
  const same = Boolean(was) && was.getTime() === at.getTime();
  const paid = paidFor(session);
  return (
    <div className={s.review} data-change-step="review">
      <section className={s.card} aria-label="What changes">
        <div className={s.faces}>
          <Face person={session.psychologist} name={firstNameOf(session.psychologist) || 'Your therapist'} line="Until now" old />
          <span className={s.arrow} aria-hidden="true"><SizedIcon name="chevron-right" size={18} /></span>
          <Face person={therapist} name={first} line="From now" />
        </div>
        <dl className={s.cells}>
          <div>
            <dt className={s.small}>When</dt>
            <dd className={s.value}>{whenText(at, timeZone)}</dd>
            <dd className={s.small}>{same ? 'Stays the same' : `Was ${whenText(was, timeZone)}`}</dd>
          </div>
          <div>
            <dt className={s.small}>Plan</dt>
            <dd className={s.value}>Single session</dd>
            <dd className={s.small}>{`Moves to ${first}`}</dd>
          </div>
        </dl>
      </section>
      <dl className={`${s.card} ${s.bill}`}>
        {/* The sum is drawn only where it adds up: one who costs less is not paid back. */}
        {extraFor(session, therapist) === 0 ? (
          <>
            <div><dt>{`1 session with ${first}`}</dt><dd>{inr(paid)}</dd></div>
            <div><dt>Already paid</dt><dd className={s.good}>{`− ${inr(paid)}`}</dd></div>
          </>
        ) : null}
        <div className={s.total}><dt>To pay</dt><dd>{inr(0)}</dd></div>
      </dl>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      <MainButton onClick={onConfirm} disabled={busy} aria-busy={busy}>Confirm change</MainButton>
    </div>
  );
}
