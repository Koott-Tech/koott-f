/**
 * Reading a therapist record for the profile (story 3.2). Pure, so each rule is
 * unit-tested on its own (__tests__/profileData.test.js).
 */

import { packageKind } from '@/lib/sessionSlots';
import { CANCELLATION_RULE } from '@/lib/policy';
import { reviewMeta } from '@/components/features/home/reviews';

export const nameOf = (t) => t?.name || `${t?.first_name || ''} ${t?.last_name || ''}`.trim();
/**
 * The name a sentence uses ("Hear Sangeetha"), decided P5: drop a leading title
 * (Dr, Doctor, Prof, Mr, Ms, Mrs, with or without the dot), then skip initials
 * (words of 1–2 letters or ending in "."). The first word left wins; if none is
 * left, the first word of the full name.
 */
const TITLE = /^(dr|doctor|prof|mr|ms|mrs)\.?$/i;
const isInitial = (w) => w.length <= 2 || w.endsWith('.');
export const firstNameOf = (t) => {
  const words = nameOf(t).split(/\s+/).filter(Boolean);
  const rest = TITLE.test(words[0] || '') ? words.slice(1) : words;
  return rest.find((w) => !isInitial(w)) || words[0] || 'them';
};
export const photoOf = (t) => t?.profile_picture_url || t?.cover_image_url || '';
export const initials = (n) => (n || '').trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || '·';

export const asList = (v) => {
  if (Array.isArray(v)) return v.filter(Boolean).map(String);
  if (typeof v === 'string' && v.trim()) {
    try { const j = JSON.parse(v); if (Array.isArray(j)) return j.filter(Boolean).map(String); } catch { /* plain text */ }
    return v.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return [];
};

/** "bipolar-disorder" → "Bipolar disorder", "adhd" → "ADHD": the record keeps slugs. */
const ACRONYMS = /^(adhd|ocd|ptsd|cbt|dbt|act|emdr|lgbtq\+?|lgbtqia\+?)$/i;
export const concernLabel = (s) => {
  const words = String(s || '').replace(/[-_]+/g, ' ').trim().split(/\s+/);
  return words.map((w, i) => (ACRONYMS.test(w) ? w.toUpperCase() : i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(' ');
};

/* ── how you can meet ── */

/** The four ways to meet, in Figma's order (Audio, Video, Chat, In person). */
export const MODES = [
  { key: 'audio', label: 'Audio call', icon: '/design/profile3/mode-phone.svg' },
  { key: 'video', label: 'Video call', icon: '/design/profile3/mode-video.svg' },
  { key: 'chat', label: 'Chat', icon: '/design/profile3/mode-chat.svg' },
  { key: 'in_person', label: 'In person', icon: '/design/profile3/mode-pin.svg' },
];
const MODE_KEY = { online: 'video', video: 'video', audio: 'audio', phone: 'audio', chat: 'chat', in_person: 'in_person', offline: 'in_person', 'in-person': 'in_person' };

/**
 * The record's session_modes as Figma's chips. "In person" carries the city when
 * the record names one ("In person · Kochi").
 */
export function meetModes(d) {
  const keys = new Set(asList(d?.session_modes).map((m) => MODE_KEY[String(m).toLowerCase()]).filter(Boolean));
  const city = String(d?.city || d?.location || '').trim();
  return MODES.filter((m) => keys.has(m.key))
    .map((m) => (m.key === 'in_person' && city ? { ...m, label: `${m.label} · ${city}` } : m));
}

/* ── "Can help you with": Individual / Couple / Sexual / Child ── */

/**
 * Which segment a condition value falls in. koott-b has no session type per
 * concern (package kinds are individual, couple and psychiatry), so the split is
 * this fixed grouping of condition values (held: H46). Anything not listed is
 * Individual.
 */
const SEGMENT_OF = {
  couple: ['relationships', 'couples', 'couple', 'marriage', 'marital', 'separation', 'divorce', 'family-conflict', 'premarital', 'infidelity',
    'relationship-skills', 'communication-skills'],
  sexual: ['sexual-health', 'intimacy', 'sexual-dysfunctions', 'sexuality', 'lgbtq', 'lgbtqia', 'gender-identity', 'lgbtqia-concerns'],
  child: ['child-adolescent', 'parenting', 'adhd', 'learning-academic', 'child-behaviour', 'child-behavior', 'exam-stress', 'bullying', 'screen-time', 'autism', 'adolescent',
    'parenting-concerns', 'academic-concerns'],
};
export const HELP_SEGMENTS = [
  { key: 'individual', label: 'Individual' },
  { key: 'couple', label: 'Couple' },
  { key: 'sexual', label: 'Sexual' },
  { key: 'child', label: 'Child' },
];
export function segmentOf(value) {
  const v = String(value || '').toLowerCase();
  return Object.keys(SEGMENT_OF).find((k) => SEGMENT_OF[k].includes(v)) || 'individual';
}

/**
 * The segments that have something in them, in Figma's order, each with its
 * conditions: [{ key, label, items }]. A psychiatrist sees no couples, so their
 * couple concerns read as Individual.
 */
export function helpSegments(expertise, { psychiatrist = false } = {}) {
  const groups = Object.fromEntries(HELP_SEGMENTS.map((s) => [s.key, []]));
  for (const c of expertise || []) {
    let k = segmentOf(c);
    if (psychiatrist && k === 'couple') k = 'individual';
    groups[k].push(c);
  }
  return HELP_SEGMENTS.filter((s) => groups[s.key].length).map((s) => ({ ...s, items: groups[s.key] }));
}

/**
 * D11.3: the segments from the record's own therapy_kinds (koott-b, a subset of
 * individual, couple, sexual, child), in Figma's order, only the kinds offered.
 * The chips are the record's concerns (Concerns-list values, most central first;
 * area_of_expertise on an older record). Individual lists them all; another kind
 * lists the concerns that fall in it, or all of them when none does. A record
 * without therapy_kinds keeps the grouping above (helpSegments).
 */
export function kindSegments(d, { psychiatrist = false } = {}) {
  const offered = new Set(asList(d?.therapy_kinds).map((k) => k.toLowerCase()));
  const concerns = concernsOf(d);
  if (!offered.size) return helpSegments(concerns, { psychiatrist });
  if (!concerns.length) return [];
  return HELP_SEGMENTS.filter((s) => offered.has(s.key)).map((s) => {
    const own = s.key === 'individual' ? concerns : concerns.filter((c) => segmentOf(c) === s.key);
    return { ...s, items: own.length ? own : concerns };
  });
}

/** The record's concerns, most central first: koott-b `concerns`, else area_of_expertise. */
export function concernsOf(d) {
  const own = asList(d?.concerns);
  return own.length ? own : asList(d?.area_of_expertise);
}

/* ── "Concerns I can help you with" ── */

/**
 * The therapist's own short lines (koott-b `concern_lines`, story 3.13), led by
 * the concerns they list first in area_of_expertise. Lines with no text are left out.
 */
export function concernLines(d) {
  const rows = (Array.isArray(d?.concern_lines) ? d.concern_lines : [])
    .filter((r) => r && String(r.line || '').trim())
    .map((r) => ({ condition: String(r.condition || '').toLowerCase(), line: String(r.line).trim() }));
  const order = concernsOf(d).map((c) => c.toLowerCase());
  const rank = (c) => { const i = order.indexOf(c); return i < 0 ? order.length : i; };
  return rows.map((r, i) => ({ ...r, i })).sort((a, b) => (rank(a.condition) - rank(b.condition)) || (a.i - b.i))
    .map(({ condition, line }) => ({ condition, line }));
}

/* ── prices ── */

/** GET /public/psychologists/:id/packages → the plans on sale. */
export const packagesOf = (body) => {
  const d = body?.data ?? body?.message ?? body;
  return (d?.packages || (Array.isArray(d) ? d : [])).filter((p) => p.is_active !== false);
};

/**
 * "Starts from": the lowest single-session price of the therapist's own session
 * types, or the record's price when no packages have come (the server HTML).
 * 0 when not bookable or nothing is priced (the stat is not drawn).
 */
export function startsFrom({ packages = [], price, bookable = true } = {}) {
  if (!bookable) return 0;
  const singles = packages.filter((p) => p && p.is_active !== false && packageKind(p).sessions === 1)
    .map((p) => Number(p.price)).filter((n) => n > 0);
  if (singles.length) return Math.min(...singles);
  return Number(price) || 0;
}

/* ── the record's text blocks ── */

/**
 * The degrees, highest first, as Figma's rows ("M.Phil in Clinical Psychology" over
 * "NIMHANS, Bengaluru"). koott-b writes each college field as "<degree> – <college>";
 * a value without that dash keeps the level as its title and the text under it.
 * Empty fields have no row.
 */
const DEGREE_SPLIT = /\s+[–—-]\s+/;
export function qualifications(d) {
  return [
    ['Doctorate', d?.phd_college], ['M.Phil', d?.mphil_college],
    ['Post-graduation', d?.pg_college], ['Graduation', d?.ug_college],
  ].filter(([, v]) => v && String(v).trim()).map(([level, v]) => {
    const text = String(v).trim();
    const at = text.search(DEGREE_SPLIT);
    if (at <= 0) return { title: level, sub: text };
    const sub = text.slice(at).replace(DEGREE_SPLIT, '').trim();
    return sub ? { title: text.slice(0, at).trim(), sub } : { title: level, sub: text };
  });
}

/**
 * The council a registration number belongs to, for the Qualifications row
 * (Figma: "Kerala Medical Council" / "Reg. no KMC90539 · verified"): RCI numbers
 * are A + digits (or carry "RCI"), TCMC and KMC are the Kerala medical councils.
 */
export function councilOf(reg) {
  const r = String(reg || '').trim().toUpperCase();
  if (!r) return '';
  if (/^RCI\b/.test(r) || /^A\d+$/.test(r)) return 'Rehabilitation Council of India';
  if (/^TCMC\b/.test(r)) return 'Travancore-Cochin Medical Council';
  if (/^KMC/.test(r)) return 'Kerala Medical Council';
  return 'Registration';
}

/**
 * The therapist's three questions. A question about cancelling or moving a
 * session answers with the one cancellation rule (lib/policy), so a profile
 * never states a different window.
 */
const ABOUT_CANCELLING = /cancel|reschedul/i;
export function faqs(d) {
  return [1, 2, 3]
    .map((n) => ({ q: String(d?.[`faq_question_${n}`] || '').trim(), a: String(d?.[`faq_answer_${n}`] || '').trim() }))
    .filter((f) => f.q)
    .map((f) => (ABOUT_CANCELLING.test(f.q) ? { ...f, a: CANCELLATION_RULE } : f));
}

/** "2 min · Video" → "2 min"; a clip's own duration wins. */
export function durationOf(item) {
  if (item?.duration) return String(item.duration);
  const head = String(item?.meta || '').split('·')[0].trim();
  return /\d/.test(head) ? head : '';
}

/** 0:42 for 42.3 s. */
export function clock(seconds) {
  const s = Math.round(Number(seconds) || 0);
  if (!s) return '';
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/* ── booking links ── */

/**
 * /book/<slug>?type=&date=&time=&plan=&step= — the params BookingFlow reads on
 * arrival. `step: 'date'` opens booking on the date step (the Book bar, P3); that
 * step needs the session type, so it is always named then, Individual included.
 */
export function bookUrl(base, { kind, slot, plan, step } = {}) {
  const q = new URLSearchParams();
  const toDate = step === 'date';
  if (kind && (kind !== 'individual' || toDate)) q.set('type', kind);
  else if (toDate) q.set('type', 'individual');
  if (slot?.date && slot?.time) { q.set('date', slot.date); q.set('time', slot.time); }
  if (plan?.id != null) q.set('plan', String(plan.id));
  if (toDate) q.set('step', 'date');
  const qs = q.toString();
  return qs ? `${base}?${qs}` : base;
}

/* ── the intro waveform (Figma 7858:80652, 45 bars) ── */

export const WAVE = [
  4.797, 4.797, 4.797, 4.797, 4.797, 4.797, 4.797, 4.797, 12.797, 16, 12.797, 9.594, 6.398, 6.398, 9.594,
  9.594, 9.594, 8, 8, 8, 8, 4.797, 4.797, 4.797, 6.398, 9.594, 8, 4.797, 4.797, 4.797,
  4.797, 4.797, 4.797, 4.797, 4.797, 12.797, 16, 12.797, 9.594, 6.398, 6.398, 9.594, 9.594, 9.594, 8,
];

/* ── "What clients say" (D11.9; Figma 10707:25690, card 10707:25698) ── */

/**
 * The details answer's `reviews` (koott-b: real ones from completed sessions first,
 * then the demo ones, `demo: true`) as Figma's cards: { id, quote, name, meta, rating, at, tags }.
 * meta is "Anxiety · 6 sessions" (home/reviews reviewMeta); a review with no words is left out.
 */
export function profileReviews(d) {
  const list = Array.isArray(d?.reviews) ? d.reviews : [];
  return list
    .filter((r) => r && String(r.words || r.quote || '').trim())
    .map((r, i) => {
      const n = Math.round(Number(r.rating));
      return {
        id: String(r.id ?? `r${i}`),
        quote: String(r.words || r.quote).trim().replace(/^[“"]|[”"]$/g, ''),
        name: String(r.by || r.name || '').trim(),
        meta: reviewMeta({ concern: r.concern, sessions: Number(r.sessions) }),
        rating: n >= 1 && n <= 5 ? n : 5,
        at: r.at || null,
        tags: (Array.isArray(r.tags) ? r.tags : []).map((t) => String(t).trim()).filter(Boolean),
      };
    });
}

/** Figma's tag row ("Felt heard 12"): the tags the reviews carry, most used first, at most `max`. */
export function reviewTags(reviews, max = 3) {
  const counts = new Map();
  for (const r of reviews || []) {
    for (const t of new Set(r.tags || [])) counts.set(t, (counts.get(t) || 0) + 1);
  }
  return [...counts.entries()].map(([label, count], i) => ({ label, count, i }))
    .sort((a, b) => (b.count - a.count) || (a.i - b.i))
    .slice(0, max)
    .map(({ label, count }) => ({ label, count }));
}

/** "2 weeks ago" for a review's date (Figma's line by the stars); '' without a date or a clock. */
export function agoText(at, now) {
  const then = Date.parse(at || '');
  if (!Number.isFinite(then) || !Number.isFinite(now)) return '';
  const days = Math.floor((now - then) / 86400000);
  if (days < 0) return '';
  const say = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'} ago`;
  if (days < 1) return 'Today';
  if (days < 7) return say(days, 'day');
  if (days < 31) return say(Math.floor(days / 7), 'week');
  if (days < 365) return say(Math.floor(days / 30), 'month');
  return say(Math.floor(days / 365), 'year');
}
