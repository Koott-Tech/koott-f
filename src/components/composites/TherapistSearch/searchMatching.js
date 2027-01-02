/**
 * What the search shows for what was typed (1 Jan 2027 design, section C):
 *
 *   ask(text, sources) →
 *     { mode: 'idle' }                     nothing, or only spaces and symbols (C2, C3)
 *     { mode: 'crisis' }                   words of someone at risk (C20; searchSuggest CRISIS)
 *     { mode: 'looking', parts, pick }     a sentence of filters, as chips (C12)
 *     { mode: 'results', rows, endings, corrected, card, crisis }        (C5-C11, C13)
 *     { mode: 'none' }                     (C17)
 *
 *   sourcesOf({ panes, cards, availabilityOf })   the topics, types and filters Koott
 *                                                 has today; the words: searchWords.js
 *
 * A "pick" is what choosing it does: { applied, label: { text, title }, icon, name }.
 * Plain functions, unit-tested in __tests__/searchMatching.test.js.
 */

import { matchesFilters } from '@/lib/filters/therapistFilters';
import { priceLabel } from '@/lib/filters/priceBands';
import { COST_ICON, FALLBACK_ICON, optionName } from '@/lib/filters/filterLook';
import { EXPERT_ROLES } from '@/data/experts';
import { appliesCrisis, isCrisis, matchTherapists, norm as letters, textHit } from './searchSuggest';
import {
  ENDINGS, FILLERS, FILTER_WORDS, LANGUAGE_ICON, LANGUAGE_LEADS, NOTHING_TOPICS, PRICE_LEADS, TOPICS, TRY_ROWS, TYPE_WORDS,
} from './searchWords';

const MAX_ROWS = 4;
const MALAYALAM = /[\u0D00-\u0D7F]/;
const LETTERS = /[\p{L}\p{N}]/u;
const PLURAL = new Map(EXPERT_ROLES.map((r) => [r.slug, r.plural]));

/** Lower case for the middle of a sentence; "OCD" stays. */
export const soft = (v) => { const t = String(v || ''); return /^[A-Z]{2}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1); };
/** norm, with "can’t" and "cant" the same word. */
const norm = (v) => letters(String(v ?? '').replace(/['’‘`]/g, ''));
const fold = (v) => String(v || '').normalize('NFC').trim();
const escape = (v) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const has = (text, phrase) => Boolean(phrase) && ` ${text} `.includes(` ${phrase} `);

/* ── what there is to find ─────────────────────────────────────────────── */

const optionOf = (panes, key, value) => (panes || []).find((p) => p.id === key)?.options
  .find((o) => String(o.value).toLowerCase() === String(value).toLowerCase() && !o.hidden) || null;

const helpsWith = (name) => `Therapists who help with ${soft(name)}`;
const topicPick = (t) => ({
  applied: t.applied, name: t.name, icon: t.icon, label: { text: t.name, title: `Therapists for ${soft(t.name)}` },
});
const typePick = (t) => ({
  applied: { type: [t.slug] }, name: t.name, icon: t.icon, label: { text: t.name, title: t.plural },
});

/** The topics, types, languages and filters that lead somewhere, from the pages' own data. */
export function sourcesOf({ panes = [], cards = [], availabilityOf = null } = {}) {
  const all = availabilityOf ? cards.map((c) => ({ ...c, availability: availabilityOf(c) || null })) : cards;
  const fitting = (applied) => all.filter((c) => matchesFilters(c, applied));
  const covered = new Set();
  const topics = [];
  for (const t of TOPICS) {
    const found = t.finds.find(([key, value]) => optionOf(panes, key, value));
    if (!found) continue;
    t.finds.forEach(([key, value]) => covered.add(`${key}:${value}`));
    const option = optionOf(panes, ...found);
    const words = [...t.words, ...(option.words || [])];
    topics.push({ ...t, words: [...new Set(words.map(norm))], applied: { [found[0]]: [String(option.value)] } });
  }
  // The rest of Koott's own lists, under their own names.
  for (const key of ['condition', 'expertise']) {
    for (const o of (panes.find((p) => p.id === key)?.options || [])) {
      if (o.hidden || covered.has(`${key}:${o.value}`)) continue;
      topics.push({
        id: `${key}:${o.value}`, name: optionName(o), line: '', icon: o.icon || FALLBACK_ICON,
        words: [...new Set([o.label, o.value, ...(o.words || [])].map(norm))], ml: [], applied: { [key]: [String(o.value)] },
      });
    }
  }
  // The sub-concerns staff keep under a concern (Concerns in the panel) lead to it: the first topic it opens.
  for (const o of (panes.find((p) => p.id === 'expertise')?.options || [])) {
    if (!o.keywords?.length) continue;
    const reach = (t) => (t.applied.expertise || []).includes(String(o.value)) || (t.applied.condition || []).some((c) => o.covers.includes(c));
    const main = topics.find(reach);
    if (!main) continue;
    main.keywords = [...new Set([...(main.keywords || []), ...o.keywords.map(norm)])].filter(Boolean);
    main.words = [...new Set([...main.words, ...main.keywords])];
  }
  const types = (panes.find((p) => p.id === 'type')?.options || []).filter((o) => !o.hidden).map((o) => ({
    slug: o.value, name: o.label, plural: PLURAL.get(o.value) || o.label, icon: o.icon,
    line: TYPE_WORDS[o.value]?.line || '', own: [o.label, o.short, ...(o.words || [])].map(norm).filter(Boolean),
    words: (TYPE_WORDS[o.value]?.words || []).map(norm),
  }));
  const languages = (panes.find((p) => p.id === 'language')?.options || []).filter((o) => !o.hidden)
    .map((o) => ({ value: o.value, names: [String(o.label).toLowerCase(), o.native].filter(Boolean) }));
  const filters = FILTER_WORDS.filter((f) => optionOf(panes, ...f.filter));
  return { topics, types, languages, filters, cards: all, fitting };
}

/** Up to three faces of the therapists a selection finds. */
export const facesOf = (applied, { fitting }) => fitting(applied).filter((c) => c.photo).slice(0, 3)
  .map((c) => ({ id: String(c.id), photo: c.photo }));

/* ── a sentence of filters (C12) ───────────────────────────────────────── */

const languagePart = (l) => ({ filter: ['language', l.value], label: `Speaks ${l.value}`, icon: LANGUAGE_ICON });
const pricePart = (n) => ({ filter: ['price', `under-${n}`], label: priceLabel(`under-${n}`), icon: COST_ICON });
const END = '(?![\\p{L}\\p{N}\\p{M}])';
const anyOf = (list) => [...list].sort((a, b) => b.length - a.length).map((w) => escape(w).replace(/ /g, '\\s+')).join('|');
const phrase = (body) => new RegExp(`(?:${body})${END}`, 'giu');
/** The first match that starts a word (no lookbehind: older iPhones cannot read it). */
function firstMatch(re, text) {
  for (const m of text.matchAll(re)) {
    if (!m.index || !/[\p{L}\p{N}\p{M}]/u.test(text[m.index - 1])) return m;
  }
  return null;
}

/** The filters named in the text: [{ filter, label, icon, at: [from, to], sure }]. */
function partsIn(text, { filters, languages, types }) {
  const out = [];
  let rest = text;
  const take = (re, make, sure) => {
    const m = firstMatch(re, rest);
    if (!m) return;
    const part = make(m);
    if (!part || out.some((p) => p.filter[0] === part.filter[0] && p.filter[1] === part.filter[1])) return;
    out.push({ ...part, at: [m.index, m.index + m[0].length], sure });
    rest = rest.slice(0, m.index) + ' '.repeat(m[0].length) + rest.slice(m.index + m[0].length);
  };
  take(phrase(`(?:${anyOf(PRICE_LEADS)})\\s*(?:₹|rs\\.?|inr)?\\s*(\\d[\\d,]{2,6})`), (m) => {
    const n = Number(m[1].replace(/,/g, ''));
    return n >= 100 ? pricePart(n) : null;
  }, true);
  for (const f of filters) {
    take(phrase(anyOf(f.words)), () => f, true);
  }
  for (const l of languages) {
    take(phrase(`(?:${anyOf(LANGUAGE_LEADS)})\\s+(?:${anyOf(l.names)})|(?:${anyOf(l.names)})[\\s-]+speaking`), () => languagePart(l), true);
  }
  for (const t of types) {
    take(phrase(anyOf(t.own)), () => ({ filter: ['type', t.slug], label: t.name, icon: t.icon }), false);
  }
  for (const f of filters) {
    if (!out.some((p) => p.filter[0] === f.filter[0])) take(phrase(anyOf(f.alone)), () => f, false);
  }
  for (const l of languages) take(phrase(anyOf(l.names)), () => languagePart(l), false);
  return { parts: out.sort((a, b) => a.at[0] - b.at[0]), rest };
}

const meant = (text) => norm(text).split(' ').filter((w) => w && !FILLERS.includes(w)).join(' ');

/** The filters in a sentence, or null when it is not one. */
export function lookingFor(text, sources) {
  const { parts, rest } = partsIn(text, sources);
  const left = meant(rest);
  const notType = parts.filter((p) => p.filter[0] !== 'type');
  if (!notType.length) return null;
  const sure = parts.some((p) => p.sure);
  const plain = notType.every((p) => p.filter[0] === 'language');
  const exact = left ? sources.topics.find((t) => norm(t.name) === left || t.words.includes(left)) : null;
  const near = !exact && sure && left ? findTopics(left, left, sources.topics)[0] : null;
  const topic = exact || (near && near.score >= 100 ? near.topic : null);
  if (!sure && left && !(topic && plain)) return null;
  if (!topic) return parts;
  const key = Object.keys(topic.applied)[0];
  const at = rest.toLowerCase().search(/[\p{L}\p{N}]/u);
  return [...parts, { filter: [key, topic.applied[key][0]], label: topic.name, icon: topic.icon, at: [at, at + rest.slice(at).trimEnd().length], topic: true }]
    .sort((a, b) => a.at[0] - b.at[0]);
}

/** The text with one of its parts taken out; '' when only small words are left. */
export function withoutPart(text, part) {
  const cut = `${text.slice(0, part.at[0])} ${text.slice(part.at[1])}`
    .replace(/\s+([,.])/g, '$1').replace(/([,.])(?:\s*[,.])+/g, '$1').replace(/^[\s,.]+|[\s,.]+$/g, '').replace(/\s+/g, ' ');
  return meant(cut) ? cut : '';
}

/** Several filters as one pick. */
export function fitsPick(parts) {
  const applied = {};
  for (const { filter: [key, value] } of parts) applied[key] = [...new Set([...(applied[key] || []), value])];
  const text = parts.map((p, i) => (i ? soft(p.label) : p.label)).join(', ');
  const only = parts.length === 1 ? parts[0] : null;
  let title = 'Therapists who fit'; // copy review
  if (only?.filter[0] === 'language') title = `Therapists who speak ${only.filter[1]}`;
  else if (['availability', 'price'].includes(only?.filter[0])) title = `Therapists ${soft(only.label)}`;
  return { applied, name: text, icon: parts[0]?.icon, label: { text, title, fits: true } };
}

/* ── topics and types ──────────────────────────────────────────────────── */

/**
 * How a topic or a type meets the text: { score, word, fuzzy, main } or null. Higher is closer.
 * `keywords` are a concern's sub-concerns: the concern comes before a topic of that name ("social anxiety").
 */
function meet(q, name, words, keywords = []) {
  const n = norm(name);
  const own = [n, ...words].filter(Boolean);
  if (q === n) return { score: 200 };
  const under = keywords.filter((w) => has(q, w)).sort((a, b) => b.length - a.length)[0];
  if (under) return { score: under === q ? 210 : 195, word: under, main: true };
  if (has(q, n)) return { score: 190 };
  const inside = words.filter((w) => has(q, w)).sort((a, b) => b.length - a.length);
  if (inside.length) return { score: 120 + Math.min(inside.join('').length, 60), word: inside[0] };
  if (n.startsWith(q)) return { score: 115 };
  const typing = q.length >= 3 && keywords.find((w) => w.startsWith(q));
  if (typing) return { score: 112, word: typing, main: true };
  if (n.split(' ').some((w) => w.startsWith(q))) return { score: 100 };
  const begun = q.length >= 2 && words.find((w) => w.startsWith(q));
  if (begun) return { score: 80, word: begun };
  if (q.length >= 3 && textHit(q, n) === 'prefix') return { score: 70 };
  if (q.length >= 4 && own.some((w) => textHit(q, w) === 'fuzzy')) return { score: 20, fuzzy: true };
  return null;
}

/** A Malayalam word in the text, or one the text begins. */
const meetMalayalam = (text, ml) => (ml || []).map(fold).find((w) => text.includes(w) || w.startsWith(text)) || null;

const best = (list) => list.sort((a, b) => b.score - a.score || a.i - b.i);

function findTopics(text, q, topics) {
  const script = MALAYALAM.test(text);
  return best(topics.map((t, i) => {
    const ml = script ? meetMalayalam(fold(text), t.ml) : null;
    const hit = ml ? { score: 150, word: ml } : q && meet(q, t.name, t.words, t.keywords);
    if (!hit) return null;
    // Two topics share a word ("tension"): the one it means most comes first.
    const first = t.first?.includes(hit.word) ? 1 : 0;
    return { ...hit, score: hit.score + first, i, topic: t };
  }).filter(Boolean));
}

const findTypes = (q, types) => (q ? best(types.map((t, i) => {
  const hit = t.own.map((n) => meet(q, n, [])).filter(Boolean).sort((a, b) => b.score - a.score)[0] || meet(q, t.name, t.words);
  return hit ? { ...hit, i, type: t } : null;
}).filter(Boolean)) : []);

/** Filters whose words the text begins: "free to…", "speaks…". */
function findFilters(text, sources) {
  const q = norm(text);
  if (q.length < 3) return [];
  const all = [
    ...sources.filters.map((f) => ({ ...f, starts: f.words.map(norm) })),
    ...sources.languages.map((l) => ({ ...languagePart(l), starts: [l.names[0], `speaks ${l.names[0]}`, `speaking ${l.names[0]}`] })),
  ];
  return all.filter((f) => f.starts.some((w) => w.startsWith(q))).slice(0, 3);
}

/* ── one answer ────────────────────────────────────────────────────────── */

export function ask(text, sources) {
  const raw = String(text || '');
  if (!LETTERS.test(raw)) return { mode: 'idle' };
  if (isCrisis(raw)) return { mode: 'crisis' };

  const looking = lookingFor(raw, sources);
  if (looking) return { mode: 'looking', parts: looking, pick: fitsPick(looking) };

  const q = norm(raw);
  let topics = findTopics(raw, q, sources.topics);
  let types = findTypes(q, sources.types);
  const people = matchTherapists(raw, sources.cards, MAX_ROWS);
  const named = people.filter((c) => textHit(raw, c.name) === 'prefix' || textHit(raw, String(c.name).replace(/^dr\.?\s+/i, '')) === 'prefix');
  const filters = findFilters(raw, sources);

  // A small slip is only corrected when nothing was spelled that way.
  const plain = topics.some((t) => !t.fuzzy) || types.some((t) => !t.fuzzy) || named.length || filters.length;
  const therapists = plain ? named : people;
  let corrected = '';
  if (plain) {
    topics = topics.filter((t) => !t.fuzzy);
    types = types.filter((t) => !t.fuzzy);
  } else if (topics.length || types.length) {
    corrected = soft(topics[0]?.topic.name || types[0].type.name);
  }

  const room = MAX_ROWS - (therapists.length ? 1 : 0);
  // A type's own name ("clin") before a topic that only shares a word with it.
  const typeFirst = types[0] && types[0].score > (topics[0]?.score || 0);
  const topicRows = topics.slice(0, 3).map(({ topic, word }) => ({
    kind: 'topic', id: topic.id, title: topic.name, sub: topic.lineFor?.[word] || topic.line || helpsWith(topic.name), icon: topic.icon, pick: topicPick(topic),
  }));
  const typeRows = types.slice(0, 2).map(({ type }) => ({
    kind: 'type', id: type.slug, title: type.name, sub: type.line, icon: type.icon, pick: typePick(type),
  }));
  const filterRows = filters.map((f) => ({ kind: 'filter', id: f.filter.join(':'), title: f.label, sub: '', icon: f.icon, pick: fitsPick([f]) }));
  const rows = [...filterRows, ...(typeFirst ? [...typeRows, ...topicRows] : [...topicRows, ...typeRows])].slice(0, room);
const faces = therapists.slice(0, MAX_ROWS - rows.length).map((c) => ({ kind: 'therapist', id: String(c.id), title: c.name, card: c }));
  // "mee" is Meera's name; "meeting people" only a word of social anxiety: the name first.
  const nameFirst = named.length > 0 && q.length >= 2 && !filterRows.length && Math.max(topics[0]?.score || 0, types[0]?.score || 0) < 100;
  if (nameFirst) rows.unshift(...faces);
  else rows.push(...faces);
  if (!rows.length) return { mode: 'none' };

  const top = topics[0];
  const byName = top && q.length >= 2 && (!top.word || top.main) && !top.fuzzy;
  const couple = top?.word && top.topic.type ? sources.types.find((t) => t.slug === top.topic.type) : null;
  const malayalam = MALAYALAM.test(raw) ? sources.languages.find((l) => l.value === 'Malayalam') : null;
  let card = null;
  if (malayalam) card = { title: 'Therapists who speak Malayalam', pick: fitsPick([languagePart(malayalam)]) };
  else if (typeFirst && !types[0].fuzzy) card = { title: `All ${types[0].type.plural.toLowerCase()}`, pick: typePick(types[0].type) };
  else if (couple) card = { title: `${couple.plural.charAt(0)}${couple.plural.slice(1).toLowerCase()}`, pick: typePick(couple) };
  else if (byName && !filterRows.length) card = { title: topicPick(top.topic).label.title, pick: topicPick(top.topic) };

  const begins = byName && norm(top.topic.name).startsWith(q) && q.length >= 2;
  return {
    mode: 'results',
    rows,
    corrected,
    endings: begins && ENDINGS[top.topic.id] ? { name: soft(top.topic.name), list: ENDINGS[top.topic.id] } : null,
    card,
    crisis: rows.some((r) => appliesCrisis(r.pick?.applied)),
  };
}

/* ── the ideas (C2) and the topics offered when nothing was found (C17) ── */

const ideaPick = (idea, sources) => {
  if (idea.topic) {
    const t = sources.topics.find((x) => x.id === idea.topic);
    return t ? topicPick(t) : null;
  }
  if (idea.type) {
    const t = sources.types.find((x) => x.slug === idea.type);
    return t ? typePick(t) : null;
  }
  const [key, value] = idea.filter;
  if (key === 'price') return fitsPick([pricePart(Number(value.replace('under-', '')))]);
  if (key === 'language') {
    const l = sources.languages.find((x) => x.value === value);
    return l ? fitsPick([languagePart(l)]) : null;
  }
  const f = sources.filters.find((x) => x.filter[0] === key && x.filter[1] === value);
  return f ? fitsPick([f]) : null;
};

/** Figma's three rows, without the ideas that would find nobody. */
export function ideaRows(sources) {
  return TRY_ROWS.map((row) => row
    .map((idea) => ({ label: idea.label, pick: ideaPick(idea, sources) }))
    .filter(({ pick }) => pick && (!sources.cards.length || sources.fitting(pick.applied).length)))
    .filter((row) => row.length);
}

export const nothingPicks = (sources) => NOTHING_TOPICS
  .map((id) => sources.topics.find((t) => t.id === id)).filter(Boolean).map(topicPick);

/** An exact topic, sub-concern or type name ("Anxiety", "family anxiety", "psychiatrist"), for Enter. */
export function exactPick(text, sources) {
  const q = norm(text);
  if (!q) return null;
  const type = sources.types.find((t) => t.own.includes(q));
  if (type) return typePick(type);
  const topic = sources.topics.find((t) => t.keywords?.includes(q)) || sources.topics.find((t) => norm(t.name) === q);
  return topic ? topicPick(topic) : null;
}
