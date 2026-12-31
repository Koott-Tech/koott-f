'use client';

import Image from 'next/image';
import { packValidity } from '@/components/composites/PackCard';
import { Button } from '@/components/primitives/Button';
import { Icon } from '@/components/primitives/Icon';
import { inr } from '@/lib/format';
import { planLeft, planSessionsLine, planTotal } from '@/lib/planPurchases';
import { sessionLength } from '@/lib/sessionLengths';
import { dateLabel, timeLabel } from '@/lib/sessionSlots';
import { TYPE_TITLE, isPsychiatryKind, readType } from '../constants';
import s from './FirstSteps.module.css';

const minutesOf = (p) => sessionLength({ package_type: /^cs_/.test(p.package_type || '') ? p.package_type : readType(p).kind }).minutes;

/** What is chosen so far, above the plans: when, where, and "Couple" for two (Figma 10901:8641). */
export function PlanChips({ slot, tz, place, kind }) {
  return (
    <ul className={s.chips} aria-label="Chosen so far">
      {slot ? (
        <li className={s.chip}>
          <Icon name="calendar" size={16} tone="current" />
          {dateLabel(slot.startsAt, tz, { weekday: 'short', day: 'numeric', month: 'short' })}, {timeLabel(slot.startsAt, tz)}
        </li>
      ) : null}
      <li className={s.chip}>
        {place === 'in_person'
          ? <><Icon name="marker-pin-01" size={16} tone="current" />In person</>
          : <><Image src="/design/booking4/google-meet.svg" alt="" width={20} height={16} style={{ width: 20, height: 16 }} />Online</>}
      </li>
      {kind === 'couple' ? <li className={s.chip}>Couple</li> : null}
    </ul>
  );
}

/** One plan: how many, what is saved against singles, what each session costs, until when. */
function PlanCard({ p, on, single, onPick }) {
  const { kind, sessions } = readType(p);
  const price = Number(p.price) || 0;
  const full = Math.round(single * sessions);
  const saved = sessions > 1 ? Math.max(Math.round(full - price), 0) : 0;
  const psychiatry = isPsychiatryKind(kind);
  const validity = sessions > 1 && Number(p.validity_days) > 0 ? packValidity(p) : '';
  let name = `${sessions} ${psychiatry ? 'consultations' : 'sessions'}`;
  let line = `${inr(Math.floor(price / sessions))} each${psychiatry ? ` · ${minutesOf(p)} min` : ''}${validity ? ` · use in ${validity.toLowerCase()}` : ''}`;
  if (sessions === 1) {
    name = psychiatry ? TYPE_TITLE[kind] : 'Single session';
    line = psychiatry ? '' : `${minutesOf(p)} min`;
  }
  return (
    <button type="button" aria-pressed={on} className={`${s.card} ${s.plan}`} onClick={() => onPick(p)}>
      <span className={s.planMain}>
        <span className={s.planTop}>
          <span className={s.planName}>{name}</span>
          {saved > 0 ? <span className={s.save}>Save {inr(saved)}</span> : null}
        </span>
        {line ? <span className={s.planLine}>{line}</span> : null}
      </span>
      <span className={s.planPrices}>
        <span className={s.planPrice}>{inr(price)}</span>
        {saved > 0 ? <s className={s.planWas}><span className={s.sr}>instead of </span>{inr(full)}</s> : null}
      </span>
    </button>
  );
}

/** A pack or plan already paid for (Figma 10901:8704): nothing to pay, one press uses a session. */
export function OwnedPacks({ offers, onPick }) {
  if (!offers?.length) return null;
  return (
    <div className={s.list} data-owned-plans="">
      {offers.map((row, i) => {
        const total = planTotal(row);
        const left = Math.min(planLeft(row), total);
        const end = row.expires_at || row.valid_until;
        return (
          <section key={row.id} className={s.pack} data-owned-plan={row.id} aria-label={row.plan_name || planSessionsLine(row)}>
            <div className={s.packTop}>
              <span>
                <span className={s.packName}>{planSessionsLine(row)}</span>
                {end ? <span className={s.packLine}>Use by {dateLabel(end, 'Asia/Kolkata', { day: 'numeric', month: 'short', year: 'numeric' })}</span> : null}
              </span>
              {total <= 12 ? (
                <span className={s.pips} aria-hidden="true">
                  {Array.from({ length: total }, (_, n) => <i key={n} data-used={n >= left || undefined} />)}
                </span>
              ) : null}
            </div>
            <Button size="lg" fullWidth kind={i === 0 ? 'primary' : 'quiet'} className={s.packButton} onPress={() => onPick(row)}>Use 1 session</Button>
          </section>
        );
      })}
    </div>
  );
}

/**
 * Step 3 of 3 · Choose a plan (Figma 10901:8358): the packs, then "Or just one". A tap is the
 * answer. `singleOf(plan)` is what one of its sessions costs on its own.
 */
export function PlanStep({ singles, bundles, plan, singleOf, onPick, offers, onPickOwned }) {
  const cards = (rows) => rows.map((p) => (
    <PlanCard key={p.id} p={p} on={Boolean(plan) && String(plan.id) === String(p.id)} single={singleOf(p)} onPick={onPick} />
  ));
  return (
    <div className={s.plans}>
      <OwnedPacks offers={offers} onPick={onPickOwned} />
      {bundles.length ? <div className={s.list} role="group" aria-label="Packs">{cards(bundles)}</div> : null}
      {singles.length ? (
        <div className={s.list} role="group" aria-label="One session">
          {bundles.length ? <span className={s.orOne}>Or just one</span> : null}
          {cards(singles)}
        </div>
      ) : null}
      {!bundles.length && !singles.length ? <p className={s.note}>No plans published for this option yet.</p> : null}
    </div>
  );
}

export default PlanStep;
