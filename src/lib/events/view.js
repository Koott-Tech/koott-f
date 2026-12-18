/**
 * An event page row (koott-b GET /event-pages/public[/:slug]) as the events
 * pages draw it (story 6.3 requirements 4 and 7): display fields only.
 *
 * Security (story 6.3; koott-b 6.4 HELD H44): the public read still carries the
 * whole `cms_data`, its `sessionJoinUrl` (the session link) and
 * `registerEventSlug` included. Nothing here copies either, or any other key it
 * does not name: the server passes only this object to the page and its client
 * islands, so the link never reaches the HTML or a client payload. The link
 * comes only from the signed-in registration read (lib/api/client
 * eventRegistrationApi), to its registered user.
 *
 * Three row shapes, read in this order:
 *   `event`      koott.in's backed-up event (koott-b 0042, story 15.2): title,
 *                description, blocks, image, location
 *   `cms_data`   in the Wix import's shape ({ title, summary, body, date, schedule, venue, image })
 *   `cms_data`   built in the events editor (topic, speakers, posterUrl, whatIsThis, takeBack …),
 *                read as stored: the editor's sample defaults (sample speakers and
 *                reviews) never show on a public page
 * Times come from koott-b's `starts_at` / `ends_at` (0042) and `cancelled` (6.4);
 * every date and time is shown in IST, whatever the visitor's or server's zone.
 */
import { isImportedEventShape, wixOriginal } from '@/data/workshopEventPageCms';

export const EVENT_TIME_ZONE = 'Asia/Kolkata';
/** The organiser line when an event names no host (Figma's "Events by Koott"). */
export const KOOTT_ORGANISER = 'Events by Koott';

const str = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const list = (v) => (Array.isArray(v) ? v : []);
/** Only http(s) and site-relative pictures. */
const picture = (v) => {
  const s = str(v);
  return /^(https?:\/\/|\/)/i.test(s) ? s : '';
};

const fmt = (options) => new Intl.DateTimeFormat('en-GB', { timeZone: EVENT_TIME_ZONE, ...options });
const F = {
  // Numbers only: month and weekday names are this file's own (en-GB writes "Sept").
  parts: fmt({ year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short' }),
  time: fmt({ hour: 'numeric', minute: '2-digit', hour12: true }),
};
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = { Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday' };

/** "7:00 pm" (IST). */
export const timeLabel = (at) => F.time.format(at).replace(/\s?([ap])\.?m\.?$/i, ' $1m').toLowerCase();

/** The date parts the page shows for an instant, in IST. */
export function dateParts(at) {
  const p = Object.fromEntries(F.parts.formatToParts(new Date(at)).map((x) => [x.type, x.value]));
  const month = MONTH_SHORT[Number(p.month) - 1];
  const wd = String(p.weekday).slice(0, 3);
  const dd = String(p.day).padStart(2, '0');
  return {
    date: `${Number(p.day)} ${month} ${p.year}`, // 12 Apr 2025
    dayMonth: `${wd}, ${dd} ${month}`, // Sat, 12 Apr
    weekday: WEEKDAYS[wd] || '', // Saturday
    month: month.toUpperCase(), // APR
    day: String(Number(p.day)), // 12
    isoDay: `${p.year}-${String(p.month).padStart(2, '0')}-${dd}`, // 2025-04-12
  };
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** The first dated value in a text ("7 March 2025, 7:00 pm", "Sat, 6 March 2032 at 11:00 AM IST"): IST noon of that day, or null. */
export function dateFromText(text) {
  const s = String(text || '');
  let y; let m; let d;
  let hit = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (hit) [y, m, d] = [+hit[1], +hit[2] - 1, +hit[3]];
  else if ((hit = s.match(/(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})/))) [d, m, y] = [+hit[1], MONTHS.indexOf(hit[2].toLowerCase()), +hit[3]];
  else if ((hit = s.match(/([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/))) [m, d, y] = [MONTHS.indexOf(hit[1].toLowerCase()), +hit[2], +hit[3]];
  if (y == null || m == null || m < 0 || !d) return null;
  return Date.UTC(y, m, d, 12, 0, 0) - 330 * 60000;
}

/** "Understanding Conflict Patterns: Discover why …" → { title, text }; no colon → { title: '', text }. */
export function splitItem(text) {
  const s = str(text).replace(/^\d+\.\s*/, '');
  const at = s.indexOf(':');
  if (at > 0 && at < 80) return { title: s.slice(0, at).trim(), text: s.slice(at + 1).trim() };
  return { title: '', text: s };
}

/**
 * The event's own blocks as the About section draws them: `p`, `h3` and `steps`
 * (a numbered list, Figma's "What You'll Learn" tiles; each item { title, text }).
 * Runs of "1. …" paragraphs (koott.in wrote some lists that way) become one list.
 */
function aboutBlocks(blocks) {
  const out = [];
  for (const b of list(blocks)) {
    const text = str(b?.text);
    if (b?.type === 'heading' && text) out.push({ type: 'h3', text });
    else if (b?.type === 'list') {
      const items = list(b.items).map((it) => splitItem(typeof it === 'string' ? it : it?.text)).filter((it) => it.text || it.title);
      if (items.length) out.push({ type: 'steps', items });
    } else if (text && /^\d+\.\s/.test(text)) {
      const last = out[out.length - 1];
      if (last?.type === 'steps' && last.numbered) last.items.push(splitItem(text));
      else out.push({ type: 'steps', numbered: true, items: [splitItem(text)] });
    } else if (text) out.push({ type: 'p', text });
  }
  return out.map(({ numbered, ...b }) => b);
}

/** Markdown-ish text ("## About the event\n…", "• item") as blocks. */
function blocksFromText(text) {
  const out = [];
  for (const raw of String(text || '').split(/\n+/)) {
    const line = raw.trim();
    if (!line || /^##\s*About the event$/i.test(line)) continue;
    if (line.startsWith('## ')) out.push({ type: 'heading', text: line.slice(3) });
    else if (/^[•-]\s/.test(line)) {
      const last = out[out.length - 1];
      const item = { text: line.replace(/^[•-]\s*/, '') };
      if (last?.type === 'list') last.items.push(item);
      else out.push({ type: 'list', items: [item] });
    } else out.push({ type: 'paragraph', text: line });
  }
  return out;
}

/** The host, as the page shows them, from the editor's speakers (first one) or speaker name. */
function hostOf(cms) {
  const first = obj(list(obj(cms.speakers).items)[0]);
  const name = str(first.name) || str(cms.speaker);
  if (!name) return null;
  return {
    name,
    role: str(first.designation) || null,
    credential: str(first.credential) || str(first.experience) || null,
    photo: picture(first.image) || null,
  };
}

/** What each row shape gives: title, summary, poster, host, blocks, when text, place. */
function contentOf(row) {
  const ev = obj(row.event);
  if (row.event && typeof row.event === 'object') {
    return {
      title: str(ev.title),
      summary: str(ev.description),
      poster: picture(wixOriginal(ev.image_url)),
      host: null,
      blocks: aboutBlocks(ev.about ? blocksFromText(ev.about) : ev.blocks),
      whenText: str(ev.when_text),
      online: ev.location ? Boolean(ev.location.online) : true,
      place: str(ev.location?.name),
    };
  }
  const cms = obj(row.cms_data);
  if (isImportedEventShape(cms)) {
    return {
      title: str(cms.title),
      summary: str(cms.summary),
      poster: picture(wixOriginal(cms.image)),
      host: null,
      blocks: aboutBlocks(blocksFromText(cms.body)),
      whenText: [str(cms.date), str(cms.schedule)].filter(Boolean).join(', '),
      online: !cms.venue || /online|meet/i.test(String(cms.venue)),
      place: str(cms.venue),
    };
  }
  const what = obj(cms.whatIsThis);
  const back = obj(cms.takeBack);
  const blocks = [];
  if (str(what.body)) blocks.push({ type: 'paragraph', text: what.body });
  const bullets = list(what.bullets).filter((b) => str(b?.text)).map((b) => ({ text: b.text }));
  if (bullets.length) blocks.push({ type: 'list', items: bullets });
  if (list(back.items).length) {
    if (str(back.title)) blocks.push({ type: 'heading', text: back.title });
    blocks.push({ type: 'list', items: list(back.items).map((it) => ({ text: it?.text })) });
  }
  const method = str(cms.method);
  return {
    title: str(cms.topic) || str(obj(cms.hero).title) || str(obj(cms.eventListCard).title),
    summary: str(obj(cms.hero).body) && !/^Speaker:/i.test(str(obj(cms.hero).body)) ? str(obj(cms.hero).body) : str(obj(cms.eventListCard).description),
    poster: picture(cms.posterUrl) || picture(cms.heroImageUrl) || picture(obj(cms.eventListCard).imageUrl),
    host: hostOf(cms),
    blocks: aboutBlocks(blocks),
    whenText: [str(cms.date), str(cms.time)].filter(Boolean).join(', ') || str(obj(cms.eventListCard).scheduleText),
    online: !method || /online/i.test(method),
    place: '',
  };
}

/**
 * The display fields of one event row. Never a join link, never `cms_data`.
 * @param {object} row  the koott-b event page row
 * @returns {object|null}
 */
export function toEventView(row) {
  if (!row || typeof row !== 'object' || !row.slug) return null;
  const c = contentOf(row);
  const startsAt = str(row.starts_at) || null;
  const endsAt = str(row.ends_at) || null;
  const startMs = startsAt ? Date.parse(startsAt) : NaN;
  const endMs = endsAt ? Date.parse(endsAt) : NaN;
  const dayAt = Number.isFinite(startMs) ? startMs : dateFromText(c.whenText);
  const parts = dayAt != null ? dateParts(dayAt) : null;
  const time = Number.isFinite(startMs)
    ? (Number.isFinite(endMs) ? `${timeLabel(startMs)} – ${timeLabel(endMs)}` : timeLabel(startMs))
    : '';
  const title = c.title || str(row.title) || str(row.seo_title).replace(/\s*\|\s*Koott$/i, '');
  return {
    slug: String(row.slug),
    title,
    summary: c.summary || str(row.seo_description),
    poster: c.poster || null,
    host: c.host,
    blocks: c.blocks,
    startsAt: Number.isFinite(startMs) ? new Date(startMs).toISOString() : null,
    endsAt: Number.isFinite(endMs) ? new Date(endMs).toISOString() : null,
    cancelled: Boolean(row.cancelled),
    whenText: c.whenText,
    date: parts?.date || c.whenText || '',
    dayMonth: parts?.dayMonth || '',
    weekday: parts?.weekday || '',
    month: parts?.month || '',
    day: parts?.day || '',
    isoDay: parts?.isoDay || '',
    time,
    startTime: Number.isFinite(startMs) ? timeLabel(startMs) : '',
    online: c.online,
    place: c.place && !/^online$/i.test(c.place) ? c.place : 'Google Meet',
  };
}

/** The views of a list answer, dropping rows that are not events; sorted by start (no start last). */
export function toEventViews(rows) {
  return list(rows).map(toEventView).filter(Boolean).sort((a, b) => {
    const x = a.startsAt ? Date.parse(a.startsAt) : (dateFromText(a.whenText) ?? Infinity);
    const y = b.startsAt ? Date.parse(b.startsAt) : (dateFromText(b.whenText) ?? Infinity);
    return x - y;
  });
}
