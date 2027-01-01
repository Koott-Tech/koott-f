'use client';

import Image from 'next/image';
import { Button } from '@/components/primitives/Button';
import { Icon } from '@/components/primitives/Icon';
import { inr } from '@/lib/format';
import { planLeft, planSessionsLine, planTotal } from '@/lib/planPurchases';
import { sessionLength } from '@/lib/sessionLengths';
import { dateLabel, timeLabel } from '@/lib/sessionSlots';
import { TYPE_TITLE, isPsychiatryKind, readType } from '../constants';
import look from '../look/Look.module.css';
import s from './FirstSteps.module.css';

const minutesOf = (p) => sessionLength({ package_type: /^cs_/.test(p.package_type || '') ? p.package_type : readType(p).kind }).minutes;

/** What is chosen so far, above the plans: when (a way back to the times), where, and "Couple" for two (Figma 10901:8641). */
export function PlanChips({ slot, tz, place, kind, onTime }) {
  const when = slot ? `${dateLabel(slot.startsAt, tz, { weekday: 'short', day: 'numeric', month: 'short' })}, ${timeLabel(slot.startsAt, tz)}` : '';
  const whenChip = <><Icon name="calendar" size={16} tone="current" />{when}</>;
  return (
    <ul className={s.chips} aria-label="Chosen so far">
      {slot ? (
        <li>
          {onTime
            ? <button type="button" className={s.chip} aria-label={`${when}, change the time`} onClick={onTime}>{whenChip}</button>
            : <span className={s.chip}>{whenChip}</span>}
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

/** "₹1,166 each": what one session of a pack costs. */
export const eachText = (p) => `${inr(Math.floor((Number(p.price) || 0) / (readType(p).sessions || 1)))} each`;

/** The plan Figma recommends: three therapy sessions to begin with. */
const isFirstThree = (p) => readType(p).sessions === 3 && !isPsychiatryKind(readType(p).kind);

/** One plan: how many, what each session costs, the price and what it saves against singles. */
function PlanCard({ p, on, single, onPick, onWhy }) {
  const { kind, sessions } = readType(p);
  const price = Number(p.price) || 0;
  const saved = sessions > 1 ? Math.max(Math.round(single * sessions) - Math.round(price), 0) : 0;
  const psychiatry = isPsychiatryKind(kind);
  let name = `${sessions} ${psychiatry ? 'consultations' : 'sessions'}`;
  let line = `${eachText(p)}${psychiatry ? ` · ${minutesOf(p)} min` : ''}`;
  if (sessions === 1) {
    name = psychiatry ? TYPE_TITLE[kind] : '1 session';
    line = psychiatry ? '' : `${minutesOf(p)} min`;
  }
  const card = (
    <button type="button" aria-pressed={on} className={`${s.card} ${s.plan}`} onClick={() => onPick(p)}>
      <span className={s.planMain}>
        <span className={s.nameRow}>
          <span className={s.planName}>{name}</span>
          {onWhy ? <span className={s.recommended}>Recommended</span> : null}
        </span>
        {line ? <span className={s.planLine}>{line}</span> : null}
      </span>
      <span className={s.planPrices}>
        <span className={s.planPrice}>{inr(price)}</span>
        {saved > 0 ? <span className={s.save}>Save {inr(saved)}</span> : null}
      </span>
    </button>
  );
  if (!onWhy) return card;
  return (
    <div className={s.best}>
      {card}
      <button type="button" className={s.why} aria-haspopup="dialog" onClick={() => onWhy(p)}>
        Give yourself 3 sessions to settle in
        <Icon name="chevron-right" size={16} tone="current" />
      </button>
    </div>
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
            <Button size="lg" fullWidth kind={i === 0 ? 'book' : 'quiet'} className={`${s.packButton} ${i === 0 ? look.main : look.quiet}`} onPress={() => onPick(row)}>Use 1 session</Button>
          </section>
        );
      })}
    </div>
  );
}

/**
 * Step 3 of 3 · Choose a plan (Figma 10901:8358): the packs, then a single session. A tap is
 * the answer. `singleOf(plan)` is what one of its sessions costs on its own; `onWhy(plan)`
 * opens "Your first 3 sessions" from the recommended one.
 */
export function PlanStep({ singles, bundles, plan, singleOf, onPick, onWhy, offers, onPickOwned }) {
  const cards = (rows) => rows.map((p) => (
    <PlanCard
      key={p.id} p={p} on={Boolean(plan) && String(plan.id) === String(p.id)} single={singleOf(p)} onPick={onPick}
      onWhy={onWhy && isFirstThree(p) ? onWhy : undefined}
    />
  ));
  const psychiatry = singles.length > 0 && isPsychiatryKind(readType(singles[0]).kind);
  return (
    <div className={s.plans}>
      <OwnedPacks offers={offers} onPick={onPickOwned} />
      {bundles.length ? <div className={s.list} role="group" aria-label="Packs">{cards(bundles)}</div> : null}
      {bundles.length && singles.length ? <p className={s.divider}>{psychiatry ? 'Single consultation' : 'Single session'}</p> : null}
      {singles.length ? <div className={s.list} role="group" aria-label="One session">{cards(singles)}</div> : null}
      {!bundles.length && !singles.length ? <p className={s.note}>No plans published for this option yet.</p> : null}
    </div>
  );
}

export default PlanStep;
