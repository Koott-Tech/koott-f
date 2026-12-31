/**
 * The words Review, the ticket and the payment states use for a session's when, where and
 * plan (31 Dec design). One place, so the screens say the same.
 */

import { dateLabel, dayKey, timeLabel } from '@/lib/sessionSlots';

const CITY = /\b(Calicut|Kozhikode|Kochi|Cochin|Ernakulam|Thrissur|Trivandrum|Thiruvananthapuram|Kannur|Malappuram|Kottayam|Kollam|Palakkad|Bangalore|Bengaluru)\b/i;

/** "Fri, 1 Jan". The comma is ours: some browsers' own format leaves it out. */
export const dayText = (at, tz) => `${dateLabel(at, tz, { weekday: 'short' })}, ${dateLabel(at, tz, { day: 'numeric', month: 'short' })}`;

/** "Fri, 1 Jan, 7:00 PM"; "Today, 4:30 PM" on the day itself. */
export function whenText(at, tz, now = Date.now()) {
  const today = dayKey(new Date(now).toISOString(), tz) === dayKey(at, tz);
  return `${today ? 'Today' : dayText(at, tz)}, ${timeLabel(at, tz)}`;
}

/** "Koott, Calicut", from the clinic's address; "Koott clinic" when it names no city we know. */
export function clinicName(address) {
  const city = String(address || '').match(CITY)?.[1];
  return city ? `Koott, ${city}` : 'Koott clinic';
}

/** Where the session is held: { icon, label, value, sub, detail } (`detail`: the ticket's second line). */
export function meetText({ place, mode, address }) {
  if (place === 'in_person') {
    return { icon: null, label: 'Where', value: clinicName(address), sub: 'Address on WhatsApp', detail: 'In person' };
  }
  const link = 'Link on WhatsApp';
  if (mode === 'audio') return { icon: 'phone', label: 'Meet on', value: 'Audio call', sub: link, detail: 'Online' };
  if (mode === 'chat') return { icon: 'message-text-circle-01', label: 'Meet on', value: 'Chat', sub: link, detail: 'Online' };
  // A session of a package has no choice of its own: it is on Google Meet.
  return { icon: 'meet', label: 'Meet on', value: 'Google Meet', sub: link, detail: 'Video call' };
}

/** "Individual" / "Just you"; "Couple" / "You and your partner"; "Psychiatry" / "15 minutes". */
export function kindText(kind, minutes) {
  if (kind === 'couple') return { value: 'Couple', sub: 'You and your partner' };
  if (String(kind || '').startsWith('psychiatry')) return { value: 'Psychiatry', sub: `${minutes} minutes` };
  return kind ? { value: 'Individual', sub: 'Just you' } : { value: 'Not chosen yet', sub: '' };
}

/** "3 sessions", "Single session", "Single consultation". */
export function planText(sessions, psychiatry = false) {
  if (sessions > 1) return `${sessions} sessions`;
  return psychiatry ? 'Single consultation' : 'Single session';
}
