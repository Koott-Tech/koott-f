/**
 * Which state an event is in (story 6.3 requirement 7; Figma "Event detail"
 * states 10359:8100), from koott-b's times (0042 `starts_at` / `ends_at`) and
 * 6.4's `cancelled`:
 *
 *   cancelled   koott-b says so, whatever the time
 *   upcoming    before the start
 *   live        from the start until the end
 *   ended       after the end
 *
 * An event with no times (an editor-built page from before 6.4's "Starts" and
 * "Ends") falls back to its date text: ended once that day is over in IST
 * (data/workshopEventPageCms eventHasEnded), else upcoming; it is never live.
 * An event with a start and no end counts as live for one hour.
 * Pure: `now` is passed in (a Date or ms), so tests and the gate's fixed clock agree.
 */
import { eventHasEnded } from '@/data/workshopEventPageCms';

export const EVENT_STATES = ['upcoming', 'live', 'ended', 'cancelled'];

/** One hour: how long an event with a start and no end is live. */
export const DEFAULT_LENGTH_MS = 60 * 60 * 1000;

const ms = (v) => {
  if (v == null || v === '') return null;
  const t = typeof v === 'number' ? v : Date.parse(v);
  return Number.isFinite(t) ? t : null;
};

/** The start and end instants (ms) of an event, or nulls. */
export function eventTimes({ startsAt, endsAt } = {}) {
  const start = ms(startsAt);
  let end = ms(endsAt);
  if (start != null && (end == null || end < start)) end = start + DEFAULT_LENGTH_MS;
  return { start, end };
}

/**
 * @param {{ startsAt?: string|null, endsAt?: string|null, cancelled?: boolean, whenText?: string }} event
 * @param {Date|number} [now]
 * @returns {'upcoming'|'live'|'ended'|'cancelled'}
 */
export function eventState(event = {}, now = Date.now()) {
  if (event.cancelled) return 'cancelled';
  const at = typeof now === 'number' ? now : now.getTime();
  const { start, end } = eventTimes(event);
  if (start == null) return eventHasEnded(event.whenText, new Date(at)) ? 'ended' : 'upcoming';
  if (at < start) return 'upcoming';
  if (at < end) return 'live';
  return 'ended';
}

/**
 * Milliseconds until the state can next change (the start, then the end), or
 * null when it cannot (ended, cancelled, no times). The page's card sets one
 * timer from this, so an open page turns Live at the start and Ended at the end.
 */
export function msUntilNextState(event = {}, now = Date.now()) {
  if (event.cancelled) return null;
  const at = typeof now === 'number' ? now : now.getTime();
  const { start, end } = eventTimes(event);
  if (start == null) return null;
  if (at < start) return start - at;
  if (at < end) return end - at;
  return null;
}

/** Is an event shown under Upcoming on /events (not ended and not cancelled)? */
export const isUpcoming = (event, now = Date.now()) => {
  const s = eventState(event, now);
  return s === 'upcoming' || s === 'live';
};
