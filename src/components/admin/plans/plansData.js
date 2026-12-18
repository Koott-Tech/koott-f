// Plans (story 8.1): what /plans-pricing sells, as koott-b data (migration 0047).
//
// GET  /api/admin/plans               { plans: [StaffPlan] }: every status, in sort order
// POST /api/admin/plans               201 { plan }
// PUT  /api/admin/plans/:id           { plan, changed }: only the fields sent change;
//                                     moving a plan = PUT sort_order on the two plans;
//                                     restoring a retired plan = PUT { status: 'draft' }
// POST /api/admin/plans/:id/retire    { plan, changed }: never deleted
// GET  /api/admin/tags                { tags: { type: [...] } }: the therapist types a plan may name
// Admins and superadmins only (requireAdmin; marketing gets 403). A 400 is
// { message, code: INVALID_PLAN | PLAN_SLUG_TAKEN, field }: the form shows the
// message under its field. Every write is audited and clears koott-f's `plans`
// tag in koott-b; whether a plan can be bought is koott-b's word (`buyable`,
// `missing`), never worked out here.
import { clearCachedLoad } from '@/components/admin/kit/useCachedLoad';
import { staffFetch } from '@/lib/api/staff';

export const PLANS_ENDPOINT = '/admin/plans';
export const TAGS_ENDPOINT = '/admin/tags';

/** useCachedLoad name + key (cached 30 s). */
export const PLANS_CACHE = ['admin-plans', 'all'];
export const TYPES_CACHE = ['admin-plan-types', 'all'];
export const clearPlansCache = () => clearCachedLoad(PLANS_CACHE[0]);

export const plansApi = {
  list: () => staffFetch(PLANS_ENDPOINT),
  create: (body) => staffFetch(PLANS_ENDPOINT, { method: 'POST', body }),
  update: (id, body) => staffFetch(`${PLANS_ENDPOINT}/${encodeURIComponent(id)}`, { method: 'PUT', body }),
  retire: (id) => staffFetch(`${PLANS_ENDPOINT}/${encodeURIComponent(id)}/retire`, { method: 'POST' }),
  tags: () => staffFetch(TAGS_ENDPOINT),
};

/** GET /admin/plans → { plans }. */
export async function fetchPlans() {
  const d = await plansApi.list();
  return { plans: Array.isArray(d?.plans) ? d.plans : [] };
}

/** GET /admin/tags → the `type` rows, as { value, label, isActive }. */
export async function fetchTherapistTypes() {
  const d = await plansApi.tags();
  const rows = d?.tags?.type;
  return { types: Array.isArray(rows) ? rows.filter((r) => r && r.value) : [] };
}

/* ------------------------------------------------------------ the words */

export const KINDS = [
  { value: 'per_session', label: 'Per session' },
  { value: 'package', label: 'Package' },
];
export const STATUSES = [
  { value: 'draft', label: 'Draft', color: 'gray' },
  { value: 'on_sale', label: 'On sale', color: 'lime' },
  { value: 'retired', label: 'Retired', color: 'neutral' },
];
export const statusOf = (value) => STATUSES.find((s) => s.value === value) || STATUSES[0];

const MISSING_WORD = { price: 'price', sessions: 'sessions', validity: 'validity' };

/** ₹4,999 (en-IN), or null when the plan is not priced. */
export function rupees(price) {
  if (price === null || price === undefined || price === '') return null;
  const n = Number(price);
  if (!Number.isFinite(n)) return null;
  return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export const daysText = (n) => (n ? `${n} ${Number(n) === 1 ? 'day' : 'days'}` : null);

/**
 * What the list says a plan can be sold as, from koott-b's `buyable` and
 * `missing`: { label, color } or null (a per-session plan, booked one at a time).
 */
export function saleState(p) {
  if (p?.buyable) return { label: 'Buyable', color: 'lime' };
  const missing = Array.isArray(p?.missing) ? p.missing : [];
  if (missing.length) return { label: `Missing: ${missing.map((m) => MISSING_WORD[m] || m).join(', ')}`, color: 'yellow' };
  if (p?.kind === 'package') return { label: 'Buyable once on sale', color: 'soft' };
  return null;
}

/* ----------------------------------------------------------------- form */

const blank = (v) => v === null || v === undefined || String(v).trim() === '';
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const NEW_PLAN = {
  name: '',
  slug: '',
  kind: 'package',
  status: 'draft',
  price: '',
  unit: '',
  note: '',
  features: '',
  highlight: false,
  session_count: '',
  validity_days: '',
  therapist_types: [],
  sort_order: '',
};

/** A plan's form values (numbers as text, features one per line). */
export function planValues(p) {
  return {
    name: p.name ?? '',
    slug: p.slug ?? '',
    kind: p.kind ?? 'package',
    status: p.status ?? 'draft',
    price: p.price === null || p.price === undefined ? '' : String(p.price),
    unit: p.unit ?? '',
    note: p.note ?? '',
    features: (p.features || []).join('\n'),
    highlight: Boolean(p.highlight),
    session_count: p.session_count == null ? '' : String(p.session_count),
    validity_days: p.validity_days == null ? '' : String(p.validity_days),
    therapist_types: [...(p.therapist_types || [])],
    sort_order: p.sort_order == null ? '' : String(p.sort_order),
  };
}

const numberOrNull = (v) => (blank(v) ? null : Number(String(v).trim()));

/** The body koott-b takes (POST, or PUT with every field). */
export function planBody(v) {
  const body = {
    name: String(v.name || '').trim(),
    slug: String(v.slug || '').trim(),
    kind: v.kind,
    status: v.status,
    price: numberOrNull(v.price),
    unit: String(v.unit || '').trim(),
    note: String(v.note || '').trim(),
    features: String(v.features || '').split('\n').map((l) => l.trim()).filter(Boolean),
    highlight: Boolean(v.highlight),
    session_count: numberOrNull(v.session_count),
    validity_days: numberOrNull(v.validity_days),
    therapist_types: [...(v.therapist_types || [])],
  };
  if (!blank(v.sort_order)) body.sort_order = Number(String(v.sort_order).trim());
  return body;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** An edit's PUT body: only the fields that differ from the plan as loaded. */
export function changedBody(plan, v) {
  const before = planBody(planValues(plan));
  const after = planBody(v);
  const out = {};
  for (const key of Object.keys(after)) if (!same(before[key], after[key])) out[key] = after[key];
  return out;
}

/** The price change an edit makes, or null: { name, from, to } (rupee text; null = not priced). */
export function priceChange(plan, v) {
  if (!plan) return null;
  const from = plan.price === null || plan.price === undefined ? null : Number(plan.price);
  const to = numberOrNull(v.price);
  if (from === to || (Number.isNaN(to) && from === null)) return null;
  return { name: String(v.name || plan.name || '').trim() || plan.name, from: rupees(from) ?? 'no price', to: rupees(to) ?? 'no price' };
}

/** The confirmation line before a price change (copy-review line, story 8.1). */
export const priceChangeText = ({ name, from, to }) =>
  `Change the price of ${name} from ${from} to ${to}? People who already bought it keep what they paid.`;

/**
 * The checks before a save: the same rules koott-b applies, so most mistakes
 * show at once; koott-b checks everything again (a duplicate slug, an unknown
 * therapist type) and its message shows under the field it names.
 */
export function validatePlan(v) {
  const whole = (x) => blank(x) || (/^\d+$/.test(String(x).trim()) && Number(x) >= 1);
  const price = String(v.price ?? '').trim();
  const slug = String(v.slug || '').trim();
  return {
    name: blank(v.name) ? 'Name is required.' : null,
    slug: !slug ? 'Slug is required.' : SLUG_RE.test(slug) ? null : 'Slug may use lower-case letters, digits and single hyphens.',
    price: !price || (Number.isFinite(Number(price)) && Number(price) >= 0) ? null : 'Price must be 0 or more.',
    session_count: whole(v.session_count) ? null : 'Sessions must be a whole number, 1 or more.',
    validity_days: whole(v.validity_days) ? null : 'Validity must be a whole number of days, 1 or more.',
    sort_order: blank(v.sort_order) || /^-?\d+$/.test(String(v.sort_order).trim()) ? null : 'Order must be a whole number.',
  };
}

/** koott-b's 400 → { errors: { field: message } } for the form (field defaults to the form's top line). */
export function serverFieldError(err) {
  const field = err?.body?.field;
  if (err?.status === 400 && field && err.message && Object.hasOwn(NEW_PLAN, field)) {
    const e = new Error(err.message);
    e.errors = { [field]: err.message };
    return e;
  }
  return err;
}

/* ---------------------------------------------------------------- order */

/**
 * Moving `plan` one place up (-1) or down (+1) in `plans` (already in order):
 * the two PUTs that swap their sort_order, [[id, sort_order], [id, sort_order]],
 * or null at either end. Two plans with the same number: the one moved goes
 * one past the other.
 */
export function moveSteps(plans, plan, direction) {
  const i = plans.findIndex((p) => p.id === plan.id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= plans.length) return null;
  const a = plans[i];
  const b = plans[j];
  const aTo = Number(b.sort_order);
  const bTo = Number(a.sort_order) === aTo ? aTo - direction : Number(a.sort_order);
  return [[a.id, aTo], [b.id, bTo]];
}

/** The list in koott-b's order (sort_order, then created_at), after a local change. */
export function inOrder(plans) {
  return [...(plans || [])].sort((a, b) => Number(a.sort_order) - Number(b.sort_order) || String(a.created_at).localeCompare(String(b.created_at)));
}
