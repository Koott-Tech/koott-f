'use client';

/**
 * "Immediate Availability" on Select slot (Figma 8049:35251): the therapist's
 * soonest free starts as day + time chips ("Today, 4:00 PM"). Presentational —
 * BookingFlow fetches the next 14 days and hands the earliest few in.
 * Styled by BookingFlow's `.bfx-when-*` rules.
 */

import { dayWord, timeLabel } from '@/lib/sessionSlots';

// dayWord lives in lib/sessionSlots (shared with the follow-up nudge); re-exported here
// so existing imports keep working.
export { dayWord };

export default function SoonSlots({
  slots = [], busy = false, error = false, onRetry, onPick, onLater, tz, selected = null,
}) {
  if (error && !slots.length) {
    return (
      <div className="bfx-when-state" role="alert">
        <p className="bfx-when-msg">We could not load the free times.</p>
        <button type="button" className="bfx-when-link" onClick={onRetry}>Retry</button>
      </div>
    );
  }
  if (busy && !slots.length) {
    return (
      <div className="bfx-when-state" aria-busy="true">
        <p className="bfx-when-msg">Finding the earliest times…</p>
      </div>
    );
  }
  if (!slots.length) {
    return (
      <div className="bfx-when-state">
        <p className="bfx-when-msg">No times in the next two weeks</p>
        <button type="button" className="bfx-when-link" onClick={onLater}>Schedule for later</button>
      </div>
    );
  }
  return (
    <div className="bfx-when-soon" role="group" aria-label="Earliest available times">
      {slots.map((x) => (
        <button
          key={x.startsAt}
          type="button"
          className={`bfx-tslot bfx-when-chip${selected === x.startsAt ? ' is-on' : ''}`}
          onClick={() => onPick && onPick(x)}
        >
          {`${dayWord(x.startsAt, tz)}, ${timeLabel(x.startsAt, tz)}`}
        </button>
      ))}
    </div>
  );
}
