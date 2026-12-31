/** What the time picker says about a zone other than the therapist's (India's). Pure. */

import { lengthLabel } from '@/lib/sessionLengths';
import { IST } from '@/lib/sessionSlots';

/** Minutes a zone's clock is ahead of UTC at a moment (summer time included). */
function offsetMinutes(tz, at) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  }).formatToParts(at).map((p) => [p.type, Number(p.value)]));
  const wall = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  return Math.round((wall - Math.floor(at.getTime() / 60000) * 60000) / 60000);
}

/** "Your times in Dubai. Irene is 1 hr 30 min ahead", or '' when both clocks agree. */
export function zoneLine(tz, firstName, at = new Date()) {
  const ahead = offsetMinutes(IST, at) - offsetMinutes(tz, at);
  if (!ahead) return '';
  const city = String(tz).split('/').pop().replace(/_/g, ' ');
  return `Your times in ${city}. ${firstName || 'Your therapist'} is ${lengthLabel(Math.abs(ahead))} ${ahead > 0 ? 'ahead' : 'behind'}`;
}
