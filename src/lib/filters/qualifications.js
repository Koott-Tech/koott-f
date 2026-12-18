/**
 * The Expertise pane (D5.1, F2): a therapist's qualifications, in two groups,
 * Role and Degree. koott-b (D0.1, migration 0054) sends every public
 * therapist's `qualifications` as { roles: string[], degrees: string[] }, the
 * arrays empty when unset. The server does not filter on it; this file does.
 *
 * One selection key (`qualification`, also the URL parameter) holds both
 * groups. Each value names its group: `role-<slug>` or `degree-<slug>`
 * (?qualification=role-psychiatrist&qualification=degree-phd), so a value
 * reads the same in the URL, in the draft and in the matcher.
 *
 * Matching: any of the ticked values within a group, and every group that has
 * a tick (and every other pane, lib/filters/therapistFilters matchesFilters).
 */

export const QUALIFICATION = 'qualification';

export const ROLE = 'role';
export const DEGREE = 'degree';

/** The group headings the sheet shows, in order. */
export const QUALIFICATION_GROUPS = [
  { id: ROLE, label: 'Role' },
  { id: DEGREE, label: 'Degree' },
];

/** koott-b's roles and degrees (D0.1), in the order the pane lists them; any other comes after, A to Z. */
export const ROLE_ORDER = [
  'Consultant Psychologist', 'Clinical Psychologist', 'Psychiatrist', 'Couples Therapist',
  'Child Psychologist', 'Counsellor', 'Psychologist',
];
export const DEGREE_ORDER = ['M.Phil', 'PhD', 'MBBS', 'MD', 'DPM', 'DNB'];

const ORDER = { [ROLE]: ROLE_ORDER, [DEGREE]: DEGREE_ORDER };
const LABEL = Object.fromEntries(QUALIFICATION_GROUPS.map((g) => [g.id, g.label]));

/** Letters and digits only: "M. Phil." and "M.Phil" are one degree, "Ph.D" and "PhD" too. */
const compact = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const slug = (v) => String(v || '').toLowerCase().replace(/\./g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** One raw role or degree → { value, label, rank }, or null when blank. Known names take koott-b's spelling. */
function entry(group, raw) {
  const text = String(raw ?? '').trim();
  if (!text) return null;
  const order = ORDER[group];
  const rank = order.findIndex((o) => compact(o) === compact(text));
  const label = rank === -1 ? text : order[rank];
  const s = slug(label);
  if (!s) return null;
  return { value: `${group}-${s}`, label, rank: rank === -1 ? order.length : rank };
}

const list = (v) => (Array.isArray(v) ? v : []);

/** A public therapist's `qualifications` as the card keeps it: { roles, degrees } of trimmed strings. */
export function qualificationsOf(p) {
  const q = p && typeof p.qualifications === 'object' && p.qualifications ? p.qualifications : {};
  const clean = (a) => list(a).map((x) => String(x ?? '').trim()).filter(Boolean);
  return { roles: clean(q.roles), degrees: clean(q.degrees) };
}

/** A card's pane values: ['role-psychiatrist', 'degree-mbbs', …]. */
export function qualificationValues(card) {
  const q = card?.qualifications || {};
  return [
    ...list(q.roles).map((r) => entry(ROLE, r)),
    ...list(q.degrees).map((d) => entry(DEGREE, d)),
  ].filter(Boolean).map((e) => e.value);
}

/** The group a pane value belongs to ('role' | 'degree'), or null for anything else. */
export function groupOf(value) {
  const m = /^(role|degree)-./.exec(String(value || ''));
  return m ? m[1] : null;
}

/**
 * The Expertise pane's options: only the roles and degrees some card has
 * (a role or degree no therapist has is not offered), Role first then
 * Degree, each in koott-b's order. Each option carries its `group` label
 * ("Role" / "Degree"), which the sheet shows as a heading.
 */
export function qualificationOptions(cards) {
  const out = [];
  for (const { id } of QUALIFICATION_GROUPS) {
    const seen = new Map();
    for (const c of cards || []) {
      const raw = id === ROLE ? c?.qualifications?.roles : c?.qualifications?.degrees;
      for (const r of list(raw)) {
        const e = entry(id, r);
        if (e && !seen.has(e.value)) seen.set(e.value, e);
      }
    }
    [...seen.values()]
      .sort((a, b) => a.rank - b.rank || a.label.localeCompare(b.label))
      .forEach((e) => out.push({ value: e.value, label: e.label, group: LABEL[id] }));
  }
  return out;
}

/**
 * True when the card has, in every group with a tick, at least one of the
 * ticked values (OR within Role, OR within Degree, AND across the two).
 * Values outside both groups are ignored. Nothing ticked: true.
 */
export function matchesQualifications(card, wanted) {
  const picks = {};
  for (const v of wanted || []) {
    const g = groupOf(v);
    if (g) (picks[g] ||= []).push(String(v));
  }
  const groups = Object.keys(picks);
  if (!groups.length) return true;
  const have = new Set(qualificationValues(card));
  return groups.every((g) => picks[g].some((v) => have.has(v)));
}
