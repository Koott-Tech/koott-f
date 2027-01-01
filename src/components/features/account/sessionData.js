/**
 * How the account screens read the client's sessions and packs (pure, so they are tested).
 * My sessions, Session details, Account and Home's floating card share them.
 */

import { packLeftToBook } from '@/lib/clientJourney';
import { httpsOnly } from '@/lib/httpsLink';
import { isPlanPurchase, planExpired } from '@/lib/planPurchases';
import { IST } from '@/lib/sessionClock';
import { minutesOf, notOverYet, startOf } from './shared';

/** The statuses of a session nobody has closed. */
export const LIVE = ['booked', 'rescheduled', 'confirmed', 'pending'];
export const isLive = (s) => LIVE.includes(String(s?.status || '').toLowerCase());

/** The link the client joins on. Different bookings carry it under different names. */
export const meetOf = (s) => httpsOnly(s?.google_meet_link || s?.google_meet_join_url || s?.meeting_link || s?.google_calendar_link || '');

/** The therapist's first name ("Irene"; "Thaniya" for "Dr. Thaniya"), or '' with none. */
export const firstNameOf = (p) => String(p?.first_name || p?.name || '').trim()
  .replace(/^(dr|mr|mrs|ms)\.?\s+/i, '').split(/\s+/)[0] || '';

/**
 * Upcoming holds a session still ahead or on (notOverYet) that nobody
 * has closed, soonest first; Past holds everything else, newest first.
 */
export function splitSessions(rows, now) {
  const up = [];
  const old = [];
  rows.forEach((x) => {
    const at = startOf(x);
    if (isLive(x) && at && notOverYet(x, at, now)) up.push({ ...x, _at: at });
    else old.push({ ...x, _at: at });
  });
  up.sort((a, b) => (a._at?.getTime() || 0) - (b._at?.getTime() || 0));
  old.sort((a, b) => (b._at?.getTime() || 0) - (a._at?.getTime() || 0));
  return { upcoming: up, past: old };
}

/** The next session that is not over yet (notOverYet), soonest first. */
export const nextSessionOf = (rows, now) => splitSessions(Array.isArray(rows) ? rows : [], now).upcoming[0] || null;

/** The newest pack that still has sessions to book (a plan that has ended has none: story 8.2). */
export function openPackOf(packs) {
  return (Array.isArray(packs) ? packs : [])
    .filter((q) => packLeftToBook(q) > 0 && !(isPlanPurchase(q) && planExpired(q)))
    .sort((a, b) => new Date(b.purchased_at || 0) - new Date(a.purchased_at || 0))[0] || null;
}

/** Until when Join stays (ms): the session's own length and an hour at least, as notOverYet keeps it upcoming. */
export const endOf = (s, at) => (at ? at.getTime() + Math.max(60, minutesOf(s)) * 60_000 : null);

/**
 * The time a moved session was first booked for, when koott-b kept one and it differs; else
 * null. Every booking keeps its first day; its first time is kept only by the first move, so
 * without the time nothing is said (it would read as midnight).
 */
export function movedFrom(session) {
  if (!session?.original_scheduled_date || !session.original_scheduled_time) return null;
  const was = startOf({ scheduled_date: session.original_scheduled_date, scheduled_time: session.original_scheduled_time });
  const at = startOf(session);
  return was && at && was.getTime() !== at.getTime() ? was : null;
}

const istDayNumber = (d) => {
  const [y, m, day] = new Intl.DateTimeFormat('en-CA', { timeZone: IST, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d).split('-').map(Number);
  return Date.UTC(y, m - 1, day) / 864e5;
};

/** "today", "tomorrow", "in 2 days": India's days between now and the session. */
export function daysAway(at, now = Date.now()) {
  if (!at) return '';
  const n = istDayNumber(at) - istDayNumber(new Date(now));
  if (n <= 0) return 'today';
  return n === 1 ? 'tomorrow' : `in ${n} days`;
}
