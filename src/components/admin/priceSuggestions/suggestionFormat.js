// HR suggests a price, Admin approves it (story 5.3, the user's decision of 26 December).
// koott-b's Suggestion (migration 0096) → the words of the table and the confirm window.
import { inr } from '@/lib/format';

/** ?status= of GET /admin/price-suggestions; open is the default and leaves the URL. */
export const STATUS_OPTIONS = [
  { value: 'decided', label: 'Decided' },
  { value: 'all', label: 'All' },
];
export const SCHEMA = { status: { type: 'single', values: STATUS_OPTIONS.map((s) => s.value) } };
export const FILTER_CONFIG = [{ key: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS, placeholder: 'Open' }];

const STATUSES = {
  open: { label: 'Open', color: 'yellow' },
  approved: { label: 'Approved', color: 'lime' },
  refused: { label: 'Refused', color: 'rose' },
  replaced: { label: 'Replaced', color: 'neutral' },
};
export const statusOf = (s) => STATUSES[s?.status] || { label: s?.status || '—', color: 'neutral' };

export const therapistOf = (s) => s?.therapist?.name || 'Therapist';

/** What is suggested: "Price for a session", "New plan: Couple 6". */
export function whatOf(s) {
  const plan = s?.plan?.name || 'Plan';
  switch (s?.kind) {
    case 'therapist_price': return 'Price for a session';
    case 'plan_price': return `Plan: ${plan}`;
    case 'new_plan': return `New plan: ${plan}`;
    case 'delete_plan': return `Delete plan: ${plan}`;
    case 'psychiatry_prices': return 'Psychiatry pricing';
    default: return plan;
  }
}

/** A new plan's facts: "For couples · Valid for 90 days". */
export function planNote(s) {
  if (!s?.plan) return '';
  const days = Number(s.plan.validity_days);
  return [s.plan.for_couple ? 'For couples' : '', days > 0 ? `Valid for ${days} day${days === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ');
}

const price = (n) => (n == null ? '—' : inr(n));
const sessions = (n) => `${n} session${Number(n) === 1 ? '' : 's'}`;

function psychiatryLines(p) {
  if (!p) return ['—'];
  return [
    `15 min: ${price(p.price15)}`,
    `30 min: ${price(p.price30)}`,
    ...(p.bundles || []).map((b) => `${b.sessions} × 15 min: ${price(b.price)}`),
  ];
}

/** One side of a suggestion ('old' | 'new') as lines, with the plan's sessions, also when they stay the same. */
export function sideLines(s, side) {
  if (s?.kind === 'psychiatry_prices') return psychiatryLines(s.psychiatry?.[side]);
  const count = s?.[`${side}_sessions`];
  const lines = [price(s?.[`${side}_price`])];
  if (count != null) lines.push(sessions(count));
  return lines;
}

/** The confirm window: "Tara Sample. Price for a session: ₹1,500 to ₹1,800." */
export function confirmText(s) {
  const side = (k) => sideLines(s, k).join(', ');
  return `${therapistOf(s)}. ${whatOf(s)}: ${side('old')} to ${side('new')}.`;
}

/** "Took the place of ₹1,700 (Test HR)", or ''. */
export function replacesNote(s) {
  const r = s?.replaces;
  if (!r) return '';
  const what = r.psychiatry ? psychiatryLines(r.psychiatry).join(', ') : r.new_price == null ? 'an earlier one' : inr(r.new_price);
  return `Took the place of ${what}${r.suggested_by?.name ? ` (${r.suggested_by.name})` : ''}`;
}

/** The plans an approval switches off, as the approver sees them: "6 sessions, 6 sessions, ₹8,100". An answer without the field: none. */
export const switchesOff = (s) => s?.switches_off || [];
export const offLine = (p) => [p.name, sessions(p.sessions), price(p.price)].join(', ');

/** The plans whose price follows the therapist's own: "Single Session: ₹1,500 to ₹1,800". An answer without the field: none. */
export const alsoChanges = (s) => s?.also_changes || [];
export const changeLine = (p) => `${p.name}: ${price(p.old)} to ${price(p.new)}`;

const KINDS = ['therapist_price', 'plan_price', 'new_plan', 'delete_plan', 'psychiatry_prices'];
/** Only an open suggestion can be decided; an outdated one, or a kind this page cannot describe, can only be refused. */
export const canRefuse = (s) => s?.status === 'open';
export const canApprove = (s) => canRefuse(s) && !s.outdated && KINDS.includes(s.kind);
