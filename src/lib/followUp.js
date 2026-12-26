/**
 * The follow-up nudge on Home (Figma 8087:4633, "Follow-up · A · Quick rebook").
 *
 * GET /clients/follow-up answers with the therapist this client last saw, the date
 * of that session (IST) and up to four bookable slots with them (IST date + time,
 * and `startsAt`, the absolute instant). These helpers turn that into the sheet's
 * words and its booking link. Pure, so they are unit-tested without rendering.
 */

import { therapistSlug } from '@/lib/therapistSlug';
import {
  IST, addDays, dateLabel, dayKey, dayWord, istToInstant, timeLabel,
} from '@/lib/sessionSlots';

const YMD = /^\d{4}-\d{2}-\d{2}$/;

/**
 * 'today' | 'yesterday' | 'N days ago', counting calendar days between two
 * 'YYYY-MM-DD' dates. null when either is unreadable or the date is ahead.
 */
export function lastSeenLabel(dateYmd, todayYmd) {
  const d = String(dateYmd || '').slice(0, 10);
  const t = String(todayYmd || '').slice(0, 10);
  if (!YMD.test(d) || !YMD.test(t)) return null;
  const days = Math.round((Date.parse(`${t}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`)) / 864e5);
  if (!Number.isFinite(days) || days < 0) return null;
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

/** Today's date in IST, the zone `last_session.date` is kept in. */
export const todayIst = (now = new Date()) => dayKey(now, IST);

/**
 * The booking URL slug for the endpoint's `therapist.name` — the same rule as
 * therapistSlug, which joins first and last name; the whole name gives the same result.
 */
export const followUpSlug = (therapist) => therapistSlug({ first_name: String(therapist?.name || ''), last_name: '' });

/**
 * /book/<slug>?type=individual&date=<IST date>&time=<IST time> — BookingFlow opens
 * on the plan step with that time held. Without a slot, just /book/<slug>.
 * With `packageId` (story 2.4: sessions already paid for, with a therapist who takes no new
 * ones) it is that package's booking, on Review with the time held.
 * null when the name gives no slug.
 */
export function followUpLink(therapist, slot, packageId = null) {
  const slug = followUpSlug(therapist);
  if (!slug) return null;
  const what = packageId ? { package: packageId } : { type: 'individual' };
  if (!slot?.date || !slot?.time) return packageId ? `/book/${slug}?${new URLSearchParams(what)}` : `/book/${slug}`;
  const q = new URLSearchParams({ ...what, date: slot.date, time: slot.time });
  return `/book/${slug}?${q.toString()}`;
}

/** The instant a slot starts, from `startsAt` or its IST date + time. */
export const slotInstant = (slot) => slot?.startsAt || istToInstant(slot?.date, slot?.time);

/**
 * A chip's two lines in `tz` (Home gives IST, the zone the link opens Booking in): { day: 'Today' | 'Tomorrow' | 'Sat' | 'Sat 13 Dec', time: '8:00 PM' }.
 * The weekday alone is enough within the coming week; past that the date is added,
 * since the slots run two weeks out.
 */
export function chipLabel(slot, tz, now = new Date()) {
  const at = slotInstant(slot);
  if (!at) return null;
  const word = dayWord(at, tz, now);
  let day = word;
  if (word !== 'Today' && word !== 'Tomorrow') {
    const ahead = dayKey(at, tz) < addDays(dayKey(now, tz), 7);
    day = ahead ? dateLabel(at, tz, { weekday: 'short' }) : word;
  }
  return { day, time: timeLabel(at, tz) };
}

/** "Book Today, 8:00 PM" — the primary button for a picked slot. */
export function bookLabel(slot, tz, now = new Date()) {
  const at = slotInstant(slot);
  if (!at) return 'See available times';
  return `Book ${dayWord(at, tz, now)}, ${timeLabel(at, tz)}`;
}

/** "Irene Cherian" -> "Irene" (the heading asks by first name). */
export const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || '';

/** The slots still ahead of `now`, soonest first, at most `n`. */
export function upcomingSlots(slots, n = 3, now = new Date()) {
  const t = now.getTime();
  return (Array.isArray(slots) ? slots : [])
    .filter((s) => {
      const at = slotInstant(s);
      return at && new Date(at).getTime() > t;
    })
    .sort((a, b) => new Date(slotInstant(a)) - new Date(slotInstant(b)))
    .slice(0, n);
}

/**
 * What GET /clients/follow-up answered, reduced to what the sheet shows: the data
 * when there is something to suggest and a therapist to name, otherwise null.
 * A therapist who is not bookable needs a package to book from (story 2.4).
 * Takes the `{ success, data }` envelope or the bare data; null/undefined (a
 * failed request) gives null.
 */
export function followUpToShow(res) {
  const data = res?.data ?? res;
  if (!data?.suggest || !data?.therapist?.name) return null;
  return data.therapist.bookable === false && !data.package_id ? null : data;
}

/** Ask the server at all? Only a signed-in client who has not closed it this browser session. */
export const shouldAskFollowUp = ({ isClient, dismissed }) => Boolean(isClient) && !dismissed;

/* Dismissal lasts the browser session (sessionStorage), wrapped because storage
   can be blocked or throw in private windows. */
export const FOLLOW_UP_DISMISS_KEY = 'koott.followUp.dismissed';

export function isFollowUpDismissed() {
  try {
    return window.sessionStorage.getItem(FOLLOW_UP_DISMISS_KEY) === '1';
  } catch (_) {
    return false;
  }
}

export function dismissFollowUp() {
  try {
    window.sessionStorage.setItem(FOLLOW_UP_DISMISS_KEY, '1');
  } catch (_) { /* storage blocked: it just shows again next visit */ }
}
