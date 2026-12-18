/**
 * "Add to calendar" on a registered event (story 6.3 requirement 8): an .ics
 * file built in the browser and handed over as a Blob, so no URL carries the
 * event, the visitor or anything about them. The file holds the event's title,
 * times, its page and "Google Meet" as the place; never the join link (it may
 * change, and koott-b sends it only to its registered user, on the page).
 */

const pad = (n) => String(n).padStart(2, '0');

/** An instant as iCalendar UTC: 20250412T133000Z. */
export function icsStamp(at) {
  const d = new Date(at);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

/** Text escaped for an iCalendar value (backslash, semicolon, comma, new lines). */
export const icsText = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Lines longer than 75 octets folded as RFC 5545 asks (a space starts each continuation). */
function fold(line) {
  const out = [];
  let rest = line;
  while (rest.length > 74) {
    out.push(rest.slice(0, 74));
    rest = ` ${rest.slice(74)}`;
  }
  out.push(rest);
  return out.join('\r\n');
}

/**
 * The calendar file's text.
 * @param {{ slug: string, title: string, startsAt: string, endsAt?: string|null, url: string, place?: string, now?: number }} e
 */
export function buildIcs({ slug, title, startsAt, endsAt, url, place = 'Google Meet', now = Date.now() }) {
  const start = Date.parse(startsAt);
  const end = endsAt ? Date.parse(endsAt) : start + 60 * 60 * 1000;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Koott//Events//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${icsText(slug)}@koott.in`,
    `DTSTAMP:${icsStamp(now)}`,
    `DTSTART:${icsStamp(start)}`,
    `DTEND:${icsStamp(end)}`,
    `SUMMARY:${icsText(title)}`,
    `LOCATION:${icsText(place)}`,
    `URL:${url}`,
    `DESCRIPTION:${icsText(url)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

/** The file's name: the event's slug, letters and dashes only. */
export const icsFileName = (slug) => `${String(slug || 'event').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'event'}.ics`;

/**
 * Hands the file to the browser: a Blob, an object URL that names only the blob,
 * a click on a download link, and the URL revoked after.
 */
export function downloadIcs(event, doc = document) {
  const blob = new Blob([buildIcs(event)], { type: 'text/calendar;charset=utf-8' });
  const href = URL.createObjectURL(blob);
  const a = doc.createElement('a');
  a.href = href;
  a.download = icsFileName(event.slug);
  a.rel = 'noopener';
  doc.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 0);
  return blob;
}
