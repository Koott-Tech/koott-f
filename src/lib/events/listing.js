/**
 * The events listing's data (story 6.3 requirement 4): the event views split
 * into Upcoming (upcoming or live, soonest first) and Past (ended or
 * cancelled, most recent first), as cards, grouped by day for the timeline.
 */
import { eventHref } from '@/lib/wixPaths';
import { eventState } from './state';

/** Figma's made covers, in turn, for events with no poster (Events 10358:7734, 10358:7784). */
export const COVER_TURNS = [
  { tone: 'cream', art: 'love' },
  { tone: 'violet', art: 'parenting' },
  { tone: 'mint', art: 'couple' },
];

const startOf = (v) => (v.startsAt ? Date.parse(v.startsAt) : null);

/** { upcoming, past } of event views at `now`. */
export function splitEvents(views = [], now = Date.now()) {
  const upcoming = [];
  const past = [];
  for (const v of views) {
    const state = eventState(v, now);
    (state === 'upcoming' || state === 'live' ? upcoming : past).push({ ...v, state });
  }
  const order = (a, b) => (startOf(a) ?? Infinity) - (startOf(b) ?? Infinity);
  upcoming.sort(order);
  past.sort((a, b) => order(b, a));
  return { upcoming, past };
}

/** A view as EventTimeline's card. `labels.cancelled` is the status line of a cancelled event. */
export function toCards(views = [], labels = {}) {
  let turn = 0;
  return views.map((v) => ({
    slug: v.slug,
    href: eventHref(v.slug),
    title: v.title,
    poster: v.poster || null,
    cover: v.poster ? null : COVER_TURNS[turn++ % COVER_TURNS.length],
    time: v.startTime || '',
    status: v.cancelled ? labels.cancelled || null : null,
    cancelled: Boolean(v.cancelled),
    host: v.host?.name ? { name: v.host.name, photo: v.host.photo || null } : null,
    place: v.place,
    online: v.online,
    dayMonth: v.dayMonth,
    weekday: v.weekday,
    isoDay: v.isoDay,
  }));
}

/** Cards on the same day together, in order: [{ key, dayMonth, weekday, events }]. */
export function groupByDay(cards = []) {
  const days = [];
  for (const c of cards) {
    const key = c.isoDay || `no-date-${c.slug}`;
    const last = days[days.length - 1];
    if (last && last.key === key) last.events.push(c);
    else days.push({ key, dayMonth: c.dayMonth || '', weekday: c.weekday || '', events: [c] });
  }
  return days;
}
