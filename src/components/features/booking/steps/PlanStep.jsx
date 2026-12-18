'use client';

import { Segment, Segmented, SegmentedList } from '@/components/primitives/Segmented';
import { TabPanel } from '@/components/primitives/Tabs';
import { isPopularPlan, packageKind } from '@/lib/sessionSlots';
import { inr } from '@/lib/format';
import { planOfferLabel } from '@/lib/planPurchases';
import s from './Steps.module.css';

const countLabel = (n, psychiatrist) => (psychiatrist
  ? (n === 1 ? '1 consultation' : `${n} consultations`)
  : (n === 1 ? '1 session' : `${n} sessions`));

function PlanList({ shown, plan, unit, isPsychiatrist, onPick }) {
  return (
    <div className={s.list}>
      {shown.map((p) => {
        const { sessions } = packageKind(p);
        const full = unit * sessions;
        const saved = Math.max(Math.round(full - Number(p.price || 0)), 0);
        // Figma 7967:20009: a single is the name and the price.
        const single = sessions === 1;
        const on = Boolean(plan) && String(plan.id) === String(p.id);
        return (
          <button key={p.id} type="button" aria-pressed={on} className={`${s.card} ${s.plan}`} onClick={() => onPick(p)}>
            <span className={s.planMain}>
              <span className={s.planTop}>
                <span className={s.planName}>{countLabel(sessions, isPsychiatrist)}</span>
                {!single && isPopularPlan(p) && <span className={`${s.pill} ${s.popular}`}>Popular</span>}
                {!single && saved > 0 && <span className={`${s.pill} ${s.save}`}>Save {inr(saved)}</span>}
              </span>
              {!single && <span className={s.planUnit}>{inr(Math.round(p.price / sessions))} /session</span>}
            </span>
            <span className={s.planPrices}>
              <span className={s.planPrice}>{inr(p.price)}</span>
              {!single && full > p.price && <s className={s.planWas}>{inr(full)}</s>}
            </span>
          </button>
        );
      })}
      {shown.length === 0 && <p className={s.someoneText}>No plans published for this option yet.</p>}
    </div>
  );
}

/**
 * Story 8.2: the client's plans bought on Pricing that this therapist can be booked
 * with ("Care Pack · 2 left"), on the same plan card, above the plans to buy. Nothing
 * to pay, so no price. A tap is the answer.
 */
function OwnedPlans({ offers, onPick }) {
  if (!offers?.length) return null;
  return (
    <div className={s.list} data-owned-plans="">
      {offers.map((row) => (
        <button key={row.id} type="button" className={`${s.card} ${s.plan}`} onClick={() => onPick(row)} data-owned-plan={row.id}>
          <span className={s.planMain}>
            <span className={s.planTop}>
              <span className={s.planName}>{planOfferLabel(row)}</span>
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

/**
 * Step 2 · Select session plan (Figma 7858:85805 Packages, 7967:20009 Single): the
 * Packages / Single track when both exist, then a row per plan with the blue
 * "Save ₹" pill, the per-session and struck prices, and "Popular" on the tier
 * isPopularPlan marks (B7). A tap is the answer.
 */
export function PlanStep({ singles, bundles, mode, onMode, shown, plan, unit, isPsychiatrist, onPick, offers, onPickOwned }) {
  const list = <PlanList shown={shown} plan={plan} unit={unit} isPsychiatrist={isPsychiatrist} onPick={onPick} />;
  const owned = <OwnedPlans offers={offers} onPick={onPickOwned} />;
  if (!(singles.length > 0 && bundles.length > 0)) return offers?.length ? <div className={s.list}>{owned}{list}</div> : list;
  const segmented = (
    <Segmented className={s.segments} selectedKey={mode} onSelectionChange={(k) => onMode(String(k))}>
      <SegmentedList aria-label="Plan kind" className={s.segTrack}>
        <Segment id="packages" className={s.seg}>Packages</Segment>
        <Segment id="single" className={s.seg}>Single</Segment>
      </SegmentedList>
      <TabPanel id="packages">{mode === 'packages' ? list : null}</TabPanel>
      <TabPanel id="single">{mode === 'single' ? list : null}</TabPanel>
    </Segmented>
  );
  return offers?.length ? <div className={s.list}>{owned}{segmented}</div> : segmented;
}

/** The badge beside the title (Figma 7858:85817): the length, and how many are in the chosen plan. */
export function PlanBadge({ length, plan, isPsychiatrist }) {
  const n = plan ? packageKind(plan).sessions : 0;
  const unitWord = isPsychiatrist ? (n === 1 ? 'Consultation' : 'Consultations') : (n === 1 ? 'Session' : 'Sessions');
  return (
    <span className={s.badge}>
      <span className={s.badgeTop}>{length}</span>
      {/* How many are in the plan — only once one is chosen, as today. */}
      {n > 0 && <span className={s.badgeBottom}>{`${n} ${unitWord}`}</span>}
    </span>
  );
}

export default PlanStep;
