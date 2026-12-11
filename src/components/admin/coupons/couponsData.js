// Coupons (admin redesign Phase 5): discount codes, percentage or flat
// rupees, with an expiry, a total cap and a per-client cap.
//
// GET /api/coupons/admin → { coupons }: every coupon, newest first, with
// used_count from coupon_redemptions. Not paged (a small set), no filters:
// status, type and the search run in the browser. ?format=csv gives every
// coupon. Admins only (requireAdmin).
//   POST /coupons/admin, PUT /coupons/admin/:id   the same body (buildRow)
//   PATCH /coupons/admin/:id/toggle               flips is_active
//   DELETE /coupons/admin/:id                     refused (409) once used
//   GET /coupons/admin/:id/redemptions            the newest 200 uses
// The server checks every rule again at payment; this page only authors them.
//
// URL keys:
//   filters  q, status (active | inactive | expired | limit, comma list), type (percentage | fixed)
//   drawer   coupon=<id>; open=<id> becomes coupon=
import { clearCachedLoad } from '@/components/admin/kit/useCachedLoad';
import { formatIndianNumber } from '@/components/admin/home/homeFormat';
import { staffFetch } from '@/lib/api/staff';

/** The drawer's URL key: ?coupon=<id>. */
export const COUPON_DRAWER_KEY = 'coupon';
/** Saved views page key. */
export const COUPONS_VIEWS_PAGE = 'coupons';
/** The list endpoint (lib/api/staff's staffFetch base), for the data and the CSV (every coupon; it takes no filters). */
export const COUPONS_ENDPOINT = '/coupons/admin';
export const COUPONS_EXPORT_URL = COUPONS_ENDPOINT;

export const STATES = [
  { value: 'active', label: 'Active', color: 'lime' },
  { value: 'expired', label: 'Expired', color: 'yellow' },
  { value: 'limit', label: 'Limit reached', color: 'yellow' },
  { value: 'inactive', label: 'Inactive', color: 'neutral' },
];
export const stateOf = (value) => STATES.find((s) => s.value === value) || STATES[3];

export const TYPES = [
  { value: 'percentage', label: 'Percentage (%)' },
  { value: 'fixed', label: 'Flat amount (₹)' },
];

/** The useUrlFilters schema. */
export const COUPONS_SCHEMA = {
  q: { type: 'text' },
  status: { type: 'multi', values: STATES.map((s) => s.value) },
  type: { type: 'single', values: TYPES.map((t) => t.value) },
};

/** FilterPanel config. */
export const COUPONS_FILTER_CONFIG = [
  { key: 'status', label: 'Status', type: 'checkboxes', options: STATES.map(({ value, label }) => ({ value, label })) },
  { key: 'type', label: 'Discount type', type: 'select', options: TYPES, placeholder: 'Any type' },
];

/** active | inactive | expired | limit, as the old page's badge worked it out (inactive first). */
export function couponState(c, now = Date.now()) {
  if (!c?.is_active) return 'inactive';
  if (c.expires_at && new Date(c.expires_at).getTime() <= now) return 'expired';
  if (c.max_redemptions != null && Number(c.used_count || 0) >= Number(c.max_redemptions)) return 'limit';
  return 'active';
}

const list = (v) => (Array.isArray(v) ? v : v ? String(v).split(',') : []);

/** The filters, in the browser (the server's order, newest first, is kept). */
export function filterCoupons(coupons, params = {}, now = Date.now()) {
  const q = String(params.q ?? '').trim().toLowerCase();
  const states = list(params.status);
  return (coupons || []).filter((c) => {
    if (states.length && !states.includes(couponState(c, now))) return false;
    if (params.type && c.discount_type !== params.type) return false;
    if (q && !`${c.code || ''} ${c.description || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

export const findCoupon = (coupons, id) => (id ? (coupons || []).find((c) => String(c.id) === String(id)) || null : null);

/* ------------------------------------------------------------- formatting */

const rupees = (v) => `₹${formatIndianNumber(v)}`;
const money = (v) => {
  const x = Number(v);
  if (!Number.isFinite(x)) return '—';
  return Number.isInteger(x) ? rupees(x) : `₹${x.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
};
export { money as formatMoney };

/** "20% off" / "₹100 off". */
export const discountText = (c) => (c?.discount_type === 'fixed' ? `${money(c.discount_value)} off` : `${Number(c?.discount_value)}% off`);

/** The caps under the discount: ["max ₹500", "min order ₹1,000"]. */
export function discountNotes(c) {
  const out = [];
  if (c?.discount_type === 'percentage' && c.max_discount_amount != null) out.push(`max ${money(c.max_discount_amount)}`);
  if (Number(c?.min_order_amount) > 0) out.push(`min order ${money(c.min_order_amount)}`);
  return out;
}

/** "12 / 100" or "12" (no total cap). */
export const usageText = (c) => `${Number(c?.used_count || 0)}${c?.max_redemptions != null ? ` / ${c.max_redemptions}` : ''}`;

const IST = 'Asia/Kolkata';
const IST_MS = 330 * 60000;

export const formatWhen = (iso) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: IST }) : '';

/** "No expiry", "Expired · 3 Dec 2026, 6:00 pm" or "3 Dec 2026, 6:00 pm · 4 days left" (the old page's wording). */
export function expiryText(iso, now = Date.now()) {
  if (!iso) return 'No expiry';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '—';
  const when = formatWhen(iso);
  if (t <= now) return `Expired · ${when}`;
  const days = Math.ceil((t - now) / 864e5);
  return `${when} · ${days} day${days === 1 ? '' : 's'} left`;
}

/* ------------------------------------------------------------------ forms */

export const CODE_RE = /^[A-Z0-9_-]{3,32}$/;

export const EXPIRY_MODES = [
  { value: 'days', label: 'In a number of days' },
  { value: 'date', label: 'On a date' },
  { value: 'none', label: 'Never' },
];

export const NEW_COUPON = Object.freeze({
  code: '',
  description: '',
  discount_type: 'percentage',
  discount_value: '',
  max_discount_amount: '',
  min_order_amount: '',
  expiry_mode: 'days',
  expires_in_days: '30',
  expiry_date: '',
  expiry_time: '23:59',
  max_redemptions: '',
  per_user_limit: '1',
  is_active: true,
});

/** Today in IST, YYYY-MM-DD (the earliest expiry date to offer). */
export const istTodayYmd = (now = Date.now()) => new Date(now + IST_MS).toISOString().slice(0, 10);

/** ISO → { date: 'YYYY-MM-DD', time: 'HH:MM' } in IST ('' when unset). */
export function splitIst(iso) {
  if (!iso) return { date: '', time: '' };
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return { date: '', time: '' };
  const s = new Date(t + IST_MS).toISOString();
  return { date: s.slice(0, 10), time: s.slice(11, 16) };
}

/** 'YYYY-MM-DD' + 'HH:MM' in IST → ISO, or null without a date. */
export function joinIst(date, time) {
  if (!date) return null;
  return new Date(`${date}T${time || '23:59'}:00+05:30`).toISOString();
}

const str = (v) => (v == null ? '' : String(v));

/** A coupon → the edit form's values. An existing expiry is edited as a date (as before). */
export function couponValues(c) {
  if (!c) return { ...NEW_COUPON };
  const { date, time } = splitIst(c.expires_at);
  return {
    code: c.code || '',
    description: c.description || '',
    discount_type: c.discount_type || 'percentage',
    discount_value: str(c.discount_value),
    max_discount_amount: str(c.max_discount_amount),
    min_order_amount: Number(c.min_order_amount) > 0 ? str(c.min_order_amount) : '',
    expiry_mode: c.expires_at ? 'date' : 'none',
    expires_in_days: '',
    expiry_date: date,
    expiry_time: time || '23:59',
    max_redemptions: str(c.max_redemptions),
    per_user_limit: c.per_user_limit != null ? str(c.per_user_limit) : '',
    is_active: Boolean(c.is_active),
  };
}

const isBlank = (v) => v == null || String(v).trim() === '';
const positive = (v) => Number.isFinite(Number(v)) && Number(v) > 0;
const notNegative = (v) => Number.isFinite(Number(v)) && Number(v) >= 0;
const wholePositive = (v) => positive(v) && Number.isInteger(Number(v));

/** The server's own checks (couponController buildRow), next to their fields. */
export function validateCoupon(v, now = Date.now()) {
  const code = String(v.code || '').trim().toUpperCase();
  const pctType = v.discount_type !== 'fixed';
  let expiry = null;
  if (v.expiry_mode === 'days' && !wholePositive(v.expires_in_days)) expiry = 'Enter a whole number of days, 1 or more.';
  if (v.expiry_mode === 'date') {
    const at = joinIst(v.expiry_date, v.expiry_time);
    if (!at) expiry = 'Pick the expiry date.';
    else if (new Date(at).getTime() <= now) expiry = 'The expiry must be in the future.';
  }
  return {
    code: !code ? 'Enter a code.' : CODE_RE.test(code) ? null : '3–32 characters: letters, numbers, - or _.',
    discount_value: !positive(v.discount_value)
      ? 'Enter an amount above 0.'
      : pctType && Number(v.discount_value) > 100
        ? 'A percentage can be 100 at most.'
        : null,
    max_discount_amount: pctType && !isBlank(v.max_discount_amount) && !notNegative(v.max_discount_amount) ? 'Enter 0 or more, or leave it blank.' : null,
    min_order_amount: !isBlank(v.min_order_amount) && !notNegative(v.min_order_amount) ? 'Enter 0 or more, or leave it blank.' : null,
    expiry,
    max_redemptions: !isBlank(v.max_redemptions) && !wholePositive(v.max_redemptions) ? 'Enter a whole number, 1 or more, or leave it blank.' : null,
    per_user_limit: !isBlank(v.per_user_limit) && !wholePositive(v.per_user_limit) ? 'Enter a whole number, 1 or more, or leave it blank.' : null,
  };
}

/**
 * POST / PUT /coupons/admin body, as the old form sent it: one of the two
 * expiry shapes (or neither, for no expiry); the cap only on a percentage.
 */
export function couponBody(v) {
  const pctType = v.discount_type !== 'fixed';
  const body = {
    code: String(v.code || '').trim().toUpperCase(),
    description: String(v.description || '').trim(),
    discount_type: pctType ? 'percentage' : 'fixed',
    discount_value: String(v.discount_value ?? '').trim(),
    max_discount_amount: pctType ? String(v.max_discount_amount ?? '').trim() : '',
    min_order_amount: String(v.min_order_amount ?? '').trim(),
    max_redemptions: String(v.max_redemptions ?? '').trim(),
    per_user_limit: String(v.per_user_limit ?? '').trim(),
    is_active: Boolean(v.is_active),
  };
  if (v.expiry_mode === 'days') body.expires_in_days = String(v.expires_in_days ?? '').trim();
  if (v.expiry_mode === 'date') body.expires_at = joinIst(v.expiry_date, v.expiry_time);
  return body;
}

/** What the discount does to a ₹1,000 booking: { off, net }, or null before there is an amount. */
export function previewOf(v, sample = 1000) {
  const value = Number(v.discount_value);
  if (!Number.isFinite(value) || value <= 0) return null;
  let off = v.discount_type === 'fixed' ? value : (sample * value) / 100;
  const cap = Number(v.max_discount_amount);
  if (v.discount_type !== 'fixed' && !isBlank(v.max_discount_amount) && Number.isFinite(cap) && cap > 0) off = Math.min(off, cap);
  off = Math.min(off, sample);
  return { off: Math.round(off), net: Math.round(sample - off) };
}

/* ------------------------------------------------------------------- data */

/** useCachedLoad name + key (cached 30 s). */
export const COUPONS_CACHE = ['coupons-admin', 'all'];

/** GET /coupons/admin → { coupons }. */
export async function fetchCoupons() {
  const d = await staffFetch(COUPONS_ENDPOINT);
  return { coupons: d?.coupons || [] };
}

export const clearCouponsCache = () => clearCachedLoad(COUPONS_CACHE[0]);

export const couponsApi = {
  create: (body) => staffFetch(COUPONS_ENDPOINT, { method: 'POST', body }),
  update: (id, body) => staffFetch(`${COUPONS_ENDPOINT}/${encodeURIComponent(id)}`, { method: 'PUT', body }),
  toggle: (id) => staffFetch(`${COUPONS_ENDPOINT}/${encodeURIComponent(id)}/toggle`, { method: 'PATCH', body: {} }),
  remove: (id) => staffFetch(`${COUPONS_ENDPOINT}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  redemptions: (id) => staffFetch(`${COUPONS_ENDPOINT}/${encodeURIComponent(id)}/redemptions`),
};

/** useCachedLoad name for one coupon's uses (key: the coupon id). */
export const REDEMPTIONS_CACHE = 'coupon-redemptions';

/** GET /coupons/admin/:id/redemptions → { redemptions }. */
export async function fetchRedemptions(id) {
  const d = await couponsApi.redemptions(id);
  return { redemptions: d?.redemptions || [] };
}

/** A redemption's client name ("Client" when the client was removed). */
export function redemptionClient(r) {
  const c = r?.client;
  const name = `${(c?.first_name || '').trim()} ${(c?.last_name || '').trim()}`.trim();
  return name || c?.email || 'Client';
}
