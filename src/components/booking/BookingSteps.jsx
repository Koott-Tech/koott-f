'use client';

/**
 * The bodies of the booking steps (Figma "Booking Flow", 7858:85648), presentational
 * only. BookingFlow renders each one in the flow, and again inside an EditSheet when a
 * row on Review and pay is tapped — so the choice and its look are the same in both.
 * Styled by BookingFlow's `.bfx-*` rules. Nothing is selected until the client picks it.
 */

import SoonSlots from '@/components/booking/SoonSlots';
import { dateLabel, isPopularPlan, packageKind, timeLabel } from '@/lib/sessionSlots';

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

/* Figma "Stepper/ Booking" (1123:9829). */
export const FX_TYPE_LABEL = {
  individual: 'Individual Therapy', couple: 'Couple Therapy',
  psychiatry_15: '15-min consultation', psychiatry_30: '30-min consultation',
};
// Each kind has its own 42 px illustration (public/design/book2).
export const K2_TYPE_ART = {
  individual: 'individual.svg', couple: 'couple.svg', others: 'others.svg',
  psychiatry_15: 'psychiatry.png', psychiatry_30: 'psychiatry.png',
};
/* Select slot's two options (Figma 8049:35251). */
export const WHEN_ICON = { now: 'when-flash', later: 'when-calendar-plus' };
// Figma "6 · Session mode" (7858:85858), in its order.
export const K2_PLACES = [['online', 'Online'], ['in_person', 'In-person']];
export const K2_PLACE_LABEL = { online: 'Online', in_person: 'In-person' };
export const K2_MODES = [['audio', 'Audio call'], ['video', 'Video call'], ['chat', 'Chat']];
export const K2_MODE_LABEL = { audio: 'Audio call', video: 'Video call', chat: 'Chat' };
export const K2_MODE_ICON = {
  audio: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M18 14.1v2.5a1.7 1.7 0 0 1-1.8 1.7 16.5 16.5 0 0 1-7.2-2.6 16.2 16.2 0 0 1-5-5A16.5 16.5 0 0 1 1.4 3.4 1.7 1.7 0 0 1 3.1 1.5h2.5a1.7 1.7 0 0 1 1.7 1.4c.1.8.3 1.6.6 2.4a1.7 1.7 0 0 1-.4 1.7l-1 1a13.3 13.3 0 0 0 5 5l1-1a1.7 1.7 0 0 1 1.8-.4c.8.3 1.6.5 2.4.6a1.7 1.7 0 0 1 1.4 1.8Z" fill="#4C9F62" /></svg>,
  video: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M18.3 6.7 14.2 10l4.1 3.3V6.7Z" fill="#4C9F62" /><rect x="1.7" y="5" width="11.7" height="10" rx="2.5" fill="#4C9F62" /></svg>,
  chat: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.3 4.2A2.5 2.5 0 0 1 5.8 1.7h8.4a2.5 2.5 0 0 1 2.5 2.5v6.6a2.5 2.5 0 0 1-2.5 2.5H8.1l-3.4 2.9a.8.8 0 0 1-1.4-.6V4.2Z" fill="#4C9F62" /></svg>,
};

/** Step 0 · What kind of session. */
export function TypeStep({ choices, kind, onChoose }) {
  return (
    <div className="bfx-types" role="group" aria-label="Kind of session">
      {choices.map(([k, label]) => (
        <button
          key={k}
          type="button"
          aria-pressed={kind === k}
          className={`bfx-type${kind === k ? ' is-on' : ''}`}
          onClick={() => onChoose(k)}
        >
          {/* Transparent rather than hidden when a file is missing, so the label keeps its place. */}
          <img
            className="bfx-type-ic"
            src={`/design/book2/${K2_TYPE_ART[k] || 'individual.svg'}`}
            alt=""
            width={42}
            height={42}
            onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }}
          />
          <span className="bfx-type-l">{FX_TYPE_LABEL[k] || label}</span>
        </button>
      ))}
    </div>
  );
}

/** Step 1 · Select slot: Immediate (the soonest times) or Schedule for later (a sheet). */
export function SlotStep({
  whenMode, slot, tz, soonSlots, soonBusy, soonErr, onNow, onLater, onRetry, onPick,
}) {
  return (
    <div className="bfx-when" role="group" aria-label="When would you like the session?">
      <button
        type="button" aria-pressed={whenMode === 'now'}
        className={`bfx-when-opt${whenMode === 'now' ? ' is-on' : ''}`}
        onClick={onNow}
      >
        <span className="bfx-when-ic"><img src={`/design/booking/${WHEN_ICON.now}.svg`} alt="" width={20} height={20} /></span>
        <span className="bfx-when-l">Immediate Availability</span>
      </button>
      {whenMode === 'now' && (
        <SoonSlots
          slots={soonSlots}
          busy={soonBusy}
          error={soonErr}
          tz={tz}
          selected={slot?.startsAt || null}
          onRetry={onRetry}
          onPick={onPick}
          onLater={onLater}
        />
      )}
      <button
        type="button" aria-pressed={whenMode === 'later'}
        className={`bfx-when-opt${whenMode === 'later' ? ' is-on' : ''}`}
        onClick={onLater}
      >
        <span className="bfx-when-ic"><img src={`/design/booking/${WHEN_ICON.later}.svg`} alt="" width={20} height={20} /></span>
        <span className="bfx-when-l">Schedule for later</span>
      </button>
      {whenMode === 'later' && slot && (
        <button type="button" className="bfx-tslot bfx-when-chip is-on bfx-when-picked" onClick={onLater}>
          {`${dateLabel(slot.startsAt, tz, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '')}, ${timeLabel(slot.startsAt, tz)}`}
        </button>
      )}
    </div>
  );
}

/** Step 2 · Select session plan (Figma 7858:85805). */
export function PlanStep({
  singles, bundles, viewMode, onViewMode, shown, plan, unit, isPsychiatrist, onPick,
}) {
  return (
    <div className="bfx-plan-wrap">
      {singles.length > 0 && bundles.length > 0 && (
        <div className="bfx-seg" role="tablist" aria-label="Plan kind">
          {['packages', 'single'].map((m) => (
            <button
              key={m} type="button" role="tab" aria-selected={viewMode === m}
              className={`bfx-seg-b ${viewMode === m ? 'is-on' : ''}`}
              onClick={() => onViewMode(m)}
            >
              {m === 'packages' ? 'Packages' : 'Single'}
            </button>
          ))}
        </div>
      )}

      <div className="bfx-plans is-k2">
        {shown.map((p) => {
          const { sessions } = packageKind(p);
          const full = unit * sessions;
          const saved = Math.max(Math.round(full - Number(p.price || 0)), 0);
          // Figma 7967:20009: a single is just the name and the price.
          const single = sessions === 1;
          const on = Boolean(plan) && String(plan.id) === String(p.id);
          return (
            <button
              key={p.id} type="button" aria-pressed={on}
              className={`bfx-planr${single ? ' is-single' : ''}${on ? ' is-on' : ''}`}
              onClick={() => onPick(p)}
            >
              <span className="bfx-planr-l">
                <span className="bfx-planr-top">
                  <span className="bfx-planr-n">
                    {isPsychiatrist
                      ? (sessions === 1 ? '1 consultation' : `${sessions} consultations`)
                      : (sessions === 1 ? '1 session' : `${sessions} sessions`)}
                  </span>
                  {!single && isPopularPlan(p) && <span className="bfx-planr-pop">Popular</span>}
                  {!single && saved > 0 && <span className="bfx-planr-save">Save {inr(saved)}</span>}
                </span>
                {!single && <span className="bfx-planr-u">{inr(Math.round(p.price / sessions))} /session</span>}
              </span>
              <span className="bfx-planr-r">
                <span className="bfx-planr-p">{inr(p.price)}</span>
                {!single && full > p.price && <s className="bfx-planr-was">{inr(full)}</s>}
              </span>
            </button>
          );
        })}
        {shown.length === 0 && <p className="bf-note">No plans published for this option yet.</p>}
      </div>
    </div>
  );
}

/** "How would you like to talk?" (Figma 7858:85858): where, then how. */
export function ModeStep({ place, mode, onPlace, onMode }) {
  return (
    <>
      <div className="bfx-seg" role="radiogroup" aria-label="Where">
        {K2_PLACES.map(([k, label]) => (
          <button
            key={k} type="button" role="radio" aria-checked={place === k}
            className={`bfx-seg-b ${place === k ? 'is-on' : ''}`}
            onClick={() => onPlace(k)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="bfx-modes" role="radiogroup" aria-label="How">
        {K2_MODES.map(([k, label]) => (
          <button
            key={k} type="button" role="radio" aria-checked={mode === k}
            className={`bfx-mode${mode === k ? ' is-on' : ''}`}
            onClick={() => onMode(k)}
          >
            <span className="bfx-mode-ic" aria-hidden>{K2_MODE_ICON[k]}</span>
            <span className="bfx-mode-l">{label}</span>
          </button>
        ))}
      </div>
      {mode && !place && <p className="bfx-mode-hint">Choose online or in-person to continue.</p>}
    </>
  );
}
