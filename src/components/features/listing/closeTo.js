/**
 * "No one fits all of this" (1 Jan 2027 design, C16): the filters as chips that can be
 * taken away, and the nearest searches that do find someone. Plain functions,
 * unit-tested in __tests__/closeTo.test.js.
 */

import { valueName } from '@/components/composites/TherapistFilters/filterConfig';
import { COST_ICON, FALLBACK_ICON } from '@/lib/filters/filterLook';
import { withValues } from '@/lib/filters/selection';
import { EXPERT_ROLES } from '@/data/experts';
import { soft } from '@/components/composites/TherapistSearch/searchMatching';
import { FILTER_WORDS, LANGUAGE_ICON, TIME_ICON } from '@/components/composites/TherapistSearch/searchWords';

const PLURAL = new Map(EXPERT_ROLES.map((r) => [r.slug, r.plural]));
const SPOKEN = new Map(FILTER_WORDS.map((f) => [f.filter.join(':'), f]));

/** Each applied value as a chip: [{ filter: [key, value], label, icon }]. */
export function partsOf(selection, panes) {
  return Object.entries(selection || {}).flatMap(([key, values]) => values.map((value) => {
    const filter = [key, value];
    const said = SPOKEN.get(filter.join(':'));
    if (said) return { filter, label: said.label, icon: said.icon };
    const option = panes.find((p) => p.id === key)?.options.find((o) => String(o.value) === String(value));
    const name = valueName(panes, key, value);
    if (key === 'language') return { filter, label: `Speaks ${name}`, icon: LANGUAGE_ICON };
    if (key === 'price') return { filter, label: name, icon: COST_ICON };
    return { filter, label: key === 'type' ? option?.label || name : name, icon: option?.icon || FALLBACK_ICON };
  }));
}

const names = (parts, key) => parts.filter((p) => p.filter[0] === key).map((p) => p.label);

/** What a selection finds, in words: "Psychiatrists free today", "Anyone who speaks Tamil". */
export function describe(selection, panes) {
  const parts = partsOf(selection, panes);
  const types = (selection.type || []).map((t) => PLURAL.get(t) || valueName(panes, 'type', t));
  const topics = ['condition', 'expertise', 'approach', 'qualification'].flatMap((k) => names(parts, k));
  const languages = (selection.language || []).map((l) => valueName(panes, 'language', l));
  let text = types.join(' and ') || (topics.length ? 'Therapists' : 'Anyone');
  if (topics.length) text += ` for ${topics.map(soft).join(' or ')}`;
  for (const k of ['availability', 'mode']) if (names(parts, k).length) text += ` ${names(parts, k).map(soft).join(' or ')}`;
  if (languages.length) text += ` who ${text.startsWith('Anyone') ? 'speaks' : 'speak'} ${languages.join(' or ')}`;
  if (selection.price?.length) text += ` ${names(parts, 'price').map(soft).join(' or ')}`;
  return text;
}

/** The line that says what was let go. */
function without(key, selection, panes) {
  if (key === 'type') return 'All therapist types';
  if (key === 'availability') return 'Any day'; // copy review
  if (key === 'language') return 'Any language'; // copy review
  if (key === 'price') {
    const limit = /^under-(\d+)$/.exec(selection.price[0]);
    return limit ? `Without the ₹${Number(limit[1]).toLocaleString('en-IN')} limit` : 'Any price'; // copy review
  }
  return `Without “${partsOf({ [key]: selection[key] }, panes).map((p) => p.label).join(', ')}”`; // copy review
}

/**
 * Up to two searches near this one that find someone: the best with one thing let go,
 * then another, or one thing alone. `count(selection, query)` → number.
 * → [{ selection, query, title, sub, icon }]
 */
export function closeTo(selection, query, panes, count) {
  const keys = Object.keys(selection);
  const rows = [];
  const seen = new Set();
  const add = (next, q, sub) => {
    const id = JSON.stringify([next, q]);
    if (!Object.keys(next).length || seen.has(id) || !count(next, q)) return;
    seen.add(id);
    const parts = partsOf(next, panes);
    const lead = parts.find((p) => p.filter[0] === 'type') || parts.find((p) => p.icon === TIME_ICON) || parts[0];
    rows.push({ selection: next, query: q, title: describe(next, panes), sub, icon: lead.icon });
  };
  if (query) add(selection, '', `Without “${query}”`);
  const oneLess = keys.map((key) => ({ key, next: withValues(selection, key, []) }))
    .map((c) => ({ ...c, n: count(c.next, '') }))
    .sort((a, b) => b.n - a.n);
  for (const { key, next } of oneLess) add(next, '', without(key, selection, panes));
  for (const key of ['availability', ...keys.filter((k) => k !== 'availability')]) {
    if (!selection[key] || keys.length < 3) continue;
    const gone = keys.filter((k) => k !== key);
    add({ [key]: selection[key] }, '', without(gone.includes('type') ? 'type' : gone[0], selection, panes));
  }
  return rows.slice(0, 2);
}
