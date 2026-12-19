/**
 * The search overlay's matching (D9.3, Figma 10745:17164 "Search v2: one field,
 * four ways in"): a concern, an everyday word, an expert type or a therapist's
 * name. Everything comes from data the pages already have, no new backend:
 *
 *   concerns    the Concerns pane's options (koott-b /tags `expertise`, + Child & teen),
 *               each with its /tags row's `conditions` words ("anxiety", "stress-burnout")
 *               as the everyday words that also find it (frame 07)
 *   experts     the eight role pages (data/experts EXPERT_ROLES), each with its
 *               listing link ({ qualification } or { q }) and lib/experts' matching rule
 *   therapists  the cards (lib/therapistCards toListCard): name and role
 *
 * Small typos still match (frame 08's note: "anxeity"): one edit, a swap of two
 * letters included, in a word of 4 letters or more.
 *
 * Plain functions, unit-tested in __tests__/searchSuggest.test.js.
 */

import { matchesFilters } from '@/lib/filters/therapistFilters';
import { expertMatches } from '@/lib/experts';
import { EXPERT_ROLES } from '@/data/experts';

/* ── text ──────────────────────────────────────────────────────────────── */

/** Lower case, letters and digits only, single spaces: "Stress-Burnout" → "stress burnout". */
export const norm = (v) => String(v ?? '').toLowerCase().normalize('NFKD')
  .replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();

const words = (v) => norm(v).split(' ').filter(Boolean);
/** "addictions" → "addiction", "relationships" → "relationship" (only a plain trailing s). */
const stem = (w) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

/** True when a and b differ by at most one insert, delete, change or swap of two neighbours. */
export function withinOneEdit(a, b) {
  if (a === b) return true;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0;
  while (i < la && i < lb && a[i] === b[i]) i += 1;
  if (la === lb) {
    if (a.slice(i + 1) === b.slice(i + 1)) return true; // one change
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2); // one swap
  }
  return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

const FUZZY_FROM = 4;

/** How one typed word meets one word of a name: 'prefix', 'fuzzy' or null. */
function wordHit(q, w) {
  if (w.startsWith(q) || w.startsWith(stem(q))) return 'prefix';
  if (q.length < FUZZY_FROM) return null;
  if (withinOneEdit(q, w) || withinOneEdit(stem(q), stem(w))) return 'fuzzy';
  // A typo inside what is still being typed: "anxe" against "anxiety".
  if (q.length < w.length && withinOneEdit(q, w.slice(0, q.length))) return 'fuzzy';
  return null;
}

/** How a query meets a name: every typed word must meet some word of it. 'prefix', 'fuzzy' or null. */
export function textHit(query, name) {
  const qs = words(query);
  const ws = words(name);
  if (!qs.length || !ws.length) return null;
  let fuzzy = false;
  for (const q of qs) {
    const hits = ws.map((w) => wordHit(q, w));
    if (hits.includes('prefix')) continue;
    if (hits.includes('fuzzy')) { fuzzy = true; continue; }
    return null;
  }
  return fuzzy ? 'fuzzy' : 'prefix';
}

/**
 * The name cut where the typed text is found, for the bold part (frames 02, 05):
 * [{ text, hit }]. The first word that starts with the query (any case) is the hit;
 * no plain hit (a typo), no bold.
 */
export function highlight(name, query) {
  const text = String(name ?? '');
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return [{ text, hit: false }];
  const lower = text.toLowerCase();
  let at = -1;
  for (let i = lower.indexOf(q); i !== -1; i = lower.indexOf(q, i + 1)) {
    if (i === 0 || !/[a-z0-9]/i.test(lower[i - 1])) { at = i; break; }
  }
  if (at === -1) return [{ text, hit: false }];
  return [
    { text: text.slice(0, at), hit: false },
    { text: text.slice(at, at + q.length), hit: true },
    { text: text.slice(at + q.length), hit: false },
  ].filter((p) => p.text);
}

/* ── concerns ──────────────────────────────────────────────────────────── */

/** Figma's "Common concerns" (frame 01), in its order; each shows only if it finds a concern we list. */
export const COMMON_CONCERNS = ['Anxiety', 'Stress', 'Depression', 'Loneliness', 'Relationships', 'Sleep', 'Trauma', 'Addictions'];
/** The three the no-match state offers (frame 08). */
export const NO_MATCH_CONCERNS = ['Anxiety', 'Stress', 'Sleep'];

/**
 * The concerns to search: the Concerns pane's options, each with its everyday
 * words (its /tags row's `conditions`). → [{ value, label, words: string[] }]
 */
export function concernsOf(panes, vocab = {}) {
  const pane = (panes || []).find((p) => p.id === 'expertise');
  const rows = Array.isArray(vocab?.expertise) ? vocab.expertise : [];
  const byValue = new Map(rows.map((r) => [String(r?.value), r]));
  return (pane?.options || []).map((o) => ({
    value: String(o.value),
    label: String(o.label),
    words: (byValue.get(String(o.value))?.conditions || []).map((c) => norm(c)).filter(Boolean),
  }));
}

/**
 * The concerns a query finds, best first: by their name (subtitle "Therapists who
 * help with …"), then by an everyday word (subtitle "Matches “…”", frame 07).
 * → [{ value, label, by: 'name' | 'word' }]
 */
export function matchConcerns(query, concerns) {
  const out = [];
  for (const c of concerns || []) {
    const byName = textHit(query, c.label) || textHit(query, c.value);
    if (byName) { out.push({ ...c, by: 'name', rank: byName === 'prefix' ? 0 : 1 }); continue; }
    const byWord = c.words.map((w) => textHit(query, w)).filter(Boolean);
    if (byWord.length) out.push({ ...c, by: 'word', rank: byWord.includes('prefix') ? 2 : 3 });
  }
  return out.sort((a, b) => a.rank - b.rank).map(({ rank, ...c }) => c);
}

/** The concern a Figma chip word stands for ("Stress" → Stress management), or null. */
export function concernForWord(word, concerns) {
  return matchConcerns(word, concerns)[0] || null;
}

/** Figma's chip words that find a concern: [{ word, concern }]. */
export function chipConcerns(list, concerns) {
  return (list || []).map((word) => ({ word, concern: concernForWord(word, concerns) })).filter((c) => c.concern);
}

/* ── experts ───────────────────────────────────────────────────────────── */

/** Figma's tile shape per role page (frame 01's "Browse by expert"). */
export const EXPERT_SHAPES = {
  'consultant-psychologist': 'ring-lime',
  'clinical-psychologist': 'half-blue',
  'couple-therapist': 'circle-pink',
  psychiatrists: 'star-purple',
  'sex-and-intimacy-specialist': 'pill-amber',
  'child-psychologists': 'circle-amber',
  'parenting-specialists': 'ring-blue',
  'geriatric-specialist': 'half-purple',
};

/** Figma's line under an expert (frames 02, 09). Only these three are drawn; the others show none. */
export const EXPERT_LINES = {
  'consultant-psychologist': 'Stress, anxiety and relationships',
  'clinical-psychologist': 'Assessment, diagnosis and treatment',
  psychiatrists: 'When medication may help',
};

/** A card as the role pages' rule reads a therapist row (lib/experts expertMatches). */
const rowOf = (card) => ({
  qualifications: card?.qualifications,
  specialist_category: card?.specialist,
  area_of_expertise: card?.rawTags,
  expertise: card?.expertise,
});

/** The role pages as search entries: [{ slug, label, shape, line, pick }]. */
export function expertsOf() {
  return EXPERT_ROLES.map((r) => ({
    slug: r.slug,
    label: r.singular,
    names: [r.singular, r.plural, r.label],
    shape: EXPERT_SHAPES[r.slug] || 'circle-pink',
    line: EXPERT_LINES[r.slug] || '',
    role: r,
    pick: r.listing?.qualification
      ? { applied: { qualification: [r.listing.qualification] }, query: '' }
      : { applied: {}, query: r.listing?.q || '' },
  }));
}

/** True when some card is one of this expert's (the role pages' rule). */
const hasCards = (expert, cards) => (cards || []).some((c) => expertMatches(rowOf(c), expert.role));

/** The experts to browse: those with at least one therapist (all of them before the cards are in). */
export function browseExperts(experts, cards) {
  if (!cards?.length) return experts;
  return experts.filter((e) => hasCards(e, cards));
}

/** The experts whose name a query finds (with at least one therapist once the cards are in). */
export function matchExperts(query, experts, cards) {
  return browseExperts(experts, cards).filter((e) => e.names.some((n) => textHit(query, n)));
}

/** The experts with therapists who help with a concern ("Experts for anxiety", frame 02), at most `max`. */
export function expertsForConcern(concernValue, experts, cards, max = 3) {
  const helping = (cards || []).filter((c) => matchesFilters(c, { expertise: [concernValue] }));
  return experts.filter((e) => helping.some((c) => expertMatches(rowOf(c), e.role))).slice(0, max);
}

/* ── therapists ────────────────────────────────────────────────────────── */

/** The therapists whose name (or, failing that, role) a query finds, at most `max`. */
export function matchTherapists(query, cards, max = 5) {
  const q = norm(query);
  if (!q) return [];
  const byName = [];
  for (const c of cards || []) {
    const hit = textHit(query, String(c.name || '').replace(/^dr\.?\s+/i, '')) || textHit(query, c.name);
    if (hit) byName.push({ card: c, rank: hit === 'prefix' ? 0 : 1 });
  }
  return byName.sort((a, b) => a.rank - b.rank).slice(0, max).map((x) => x.card);
}

/* ── crisis words (frame 09; needs Koott's clinical sign-off) ─────────── */

const CRISIS = [
  /\bsuicid/, /\bkill(ing)? (my ?self|me)\b/, /\bself ?harm/, /\bhurt(ing)? my ?self\b/, /\bcut(ting)? my ?self\b/,
  /\bend(ing)? (my|it all|my life)\b/, /\bwant to die\b/, /\bdon ?t want to live\b/, /\bno reason to live\b/,
];

/** True when the query reads as someone at risk (help first, booking below). */
export function isCrisis(query) {
  const q = ` ${norm(query)} `;
  return q.trim().length > 0 && CRISIS.some((re) => re.test(q));
}

/**
 * Concerns whose pick must still show the helpline (koott-b 0055 "Suicide & self-harm
 * prevention"): a plain filter is never all the page shows for them.
 */
export const CRISIS_CONCERNS = ['suicide-self-harm'];

/** True when a concern value is one of CRISIS_CONCERNS. */
export const isCrisisConcern = (value) => CRISIS_CONCERNS.includes(String(value ?? ''));

/** True when an applied selection ({ expertise: [...] }) holds a crisis concern. */
export function appliesCrisis(applied) {
  return (Array.isArray(applied?.expertise) ? applied.expertise : []).some(isCrisisConcern);
}

/* ── one answer for the overlay ────────────────────────────────────────── */

/**
 * What the overlay shows for a query:
 *   { mode: 'idle' }                          nothing typed (frames 01, 06)
 *   { mode: 'crisis', experts }               frame 09: help first, then two experts
 *   { mode: 'results', concerns, concernFor, expertsFor, experts, therapists, crisis }   frames 02, 05, 07;
 *                                             crisis: a found concern is a crisis concern, so the
 *                                             helpline shows above the results
 *   { mode: 'none' }                          frame 08
 */
export function suggest(query, { concerns = [], experts = [], cards = [] } = {}) {
  const q = norm(query);
  if (!q) return { mode: 'idle' };
  if (isCrisis(query)) {
    const two = ['consultant-psychologist', 'psychiatrists'].map((s) => experts.find((e) => e.slug === s)).filter(Boolean);
    return { mode: 'crisis', experts: two };
  }
  const foundConcerns = matchConcerns(query, concerns).slice(0, 3);
  const top = foundConcerns[0] || null;
  const expertsFor = top ? expertsForConcern(top.value, experts, cards) : [];
  const shown = new Set(expertsFor.map((e) => e.slug));
  const foundExperts = matchExperts(query, experts, cards).filter((e) => !shown.has(e.slug));
  const therapists = matchTherapists(query, cards);
  if (!foundConcerns.length && !foundExperts.length && !therapists.length) return { mode: 'none' };
  return {
    mode: 'results',
    concerns: foundConcerns,
    concernFor: top && foundConcerns.length === 1 ? top : null,
    expertsFor: foundConcerns.length === 1 ? expertsFor : [],
    experts: foundExperts,
    therapists,
    crisis: foundConcerns.some((c) => isCrisisConcern(c.value)),
  };
}

/* ── recent searches (frame 06), this browser only ────────────────────── */

export const RECENT_KEY = 'koott.search.recent';
export const RECENT_MAX = 6;

const keyOf = (r) => `${r.kind}:${r.id}`;

/** The recent list after picking `entry` (newest first, no repeats, at most RECENT_MAX). */
export function withRecent(list, entry) {
  if (!entry?.kind || entry.id == null) return list || [];
  const k = keyOf(entry);
  return [entry, ...(list || []).filter((r) => keyOf(r) !== k)].slice(0, RECENT_MAX);
}

/** The stored list, or [] (no storage, bad data). */
export function readRecent(storage = typeof window === 'undefined' ? null : window.localStorage) {
  try {
    const v = JSON.parse(storage?.getItem(RECENT_KEY) || '[]');
    return Array.isArray(v) ? v.filter((r) => r && r.kind && r.id != null && r.label).slice(0, RECENT_MAX) : [];
  } catch (_) {
    return [];
  }
}

export function writeRecent(list, storage = typeof window === 'undefined' ? null : window.localStorage) {
  try {
    if (!list?.length) storage?.removeItem(RECENT_KEY);
    else storage?.setItem(RECENT_KEY, JSON.stringify(list.slice(0, RECENT_MAX)));
  } catch (_) { /* private mode, full storage: no history */ }
}
