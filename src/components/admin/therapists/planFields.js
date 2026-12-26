// The price of a therapy session and the therapist's plans in Edit profile (story 5.3): what the
// fields show, what is wrong with them, and what goes to PUT /admin/psychologists/:id. Admin's price
// counts at once; HR's is kept by koott-b as a suggestion (its utils/priceSuggestions.js).
//
// Only what was changed is sent, for a plan too: its id and the changed fields. koott-b leaves the
// rest as it is, so an old price on the screen is never written back, or suggested.

import { isPsychiatristTitle } from './therapistFormat';

/** Who has the fields. A psychiatrist's prices have a form of their own (PricingForm). */
export const entersPrices = (user, row) => ['hr', 'admin', 'superadmin'].includes(user?.role) && Boolean(row?.linked) && row.role !== 'psychiatrist';
/** The same in Add therapist: a psychiatrist is known by the designation, as Edit profile knows one. */
export const addsPrices = (user, designation) => entersPrices(user, { linked: true }) && !isPsychiatristTitle(designation);
/** Whose price is only a suggestion. */
export const suggestsPrices = (user) => user?.role === 'hr';

// koott-b's own words (utils/therapistPlans.js, utils/priceSuggestions.js), without "Nothing was saved."
export const PRICE_MESSAGE = 'The price must be in whole rupees, such as 1500.';
export const PRICE_TOO_HIGH = 'This price is too high. The highest is ₹9,99,99,999.';
export const SESSIONS_MESSAGE = 'Enter a whole number, 1 or more.';
const MAX_PRICE = 99999999;

const text = (v) => String(v ?? '').trim();
/** A stored price as a field shows it: ₹0 is no price, so the field is empty. */
const priceText = (v) => (Number(v) > 0 ? String(Number(v)) : '');
const isCouple = (type) => /couple|cpl/i.test(String(type || ''));
const elsewhere = (p) => /^psychiatry/i.test(String(p.package_type || '')) || (p.currency && String(p.currency).toUpperCase() !== 'INR');

export const priceKey = (plan) => `price_${plan.id}`;
export const sessionsKey = (plan) => `sessions_${plan.id}`;

/** The plans whose price and sessions can be changed here: on, for therapy, in rupees. By size, as stored within one. */
export function priceRows(packages) {
  return (Array.isArray(packages) ? packages : [])
    .filter((p) => p && p.id && p.is_active !== false && !elsewhere(p))
    .map((p) => ({
      id: String(p.id),
      name: text(p.name) || 'Single Session',
      couple: isCouple(p.package_type),
      saved: { price: priceText(p.price), sessions: String(Number(p.session_count) || 1) },
    }))
    .sort((a, b) => a.saved.sessions - b.saved.sessions);
}

/** The form's values for them. `raw`: the therapist's stored row, null when it did not load. */
export function priceValues(raw, packages) {
  const rows = Array.isArray(packages) ? priceRows(packages) : null;
  const own = raw && 'individual_session_price' in raw ? priceText(raw.individual_session_price) : null;
  const values = { prices: { own, rows }, price: own ?? '', newPlans: [], removed: [] };
  (rows || []).forEach((plan) => {
    values[priceKey(plan)] = plan.saved.price;
    values[sessionsKey(plan)] = plan.saved.sessions;
  });
  return values;
}

/** Is this stored plan to be deleted with the next save? Its fields then count for nothing. */
export const isRemoved = (v, id) => (v.removed || []).includes(id);
/** The stored plans that stay. */
const keptRows = (v) => (v.prices.rows || []).filter((plan) => !isRemoved(v, plan.id));

/** One more plan, empty. `key` is the form's own number for it. */
export const emptyPlan = (plans) => ({ key: `new-${1 + Math.max(0, ...plans.map((p) => Number(p.key.slice(4))))}`, name: '', kind: null, price: '', sessions: '', validity: '' });
export const newPlanKey = (plan, field) => `${plan.key}_${field}`;

/** Whole rupees above ₹0. What is stored may stay as it is, also empty or with paise. */
function priceError(value, saved = null) {
  const typed = text(value);
  if (typed === saved) return null;
  if (!/^\d+$/.test(typed) || Number(typed) === 0) return PRICE_MESSAGE;
  return Number(typed) > MAX_PRICE ? PRICE_TOO_HIGH : null;
}
const sessionsError = (value, saved = null) => (text(value) === saved || /^0*[1-9]\d{0,3}$/.test(text(value)) ? null : SESSIONS_MESSAGE);

/** { field: message } for the prices and the plans. `validityError`: the form's check of a validity. */
export function priceErrors(v, validityError) {
  const errors = {};
  if (!v.prices) return errors;
  if (v.prices.own !== null) errors.price = priceError(v.price, v.prices.own);
  keptRows(v).forEach((plan) => {
    errors[priceKey(plan)] = priceError(v[priceKey(plan)], plan.saved.price);
    errors[sessionsKey(plan)] = sessionsError(v[sessionsKey(plan)], plan.saved.sessions);
  });
  (v.newPlans || []).forEach((plan) => {
    errors[newPlanKey(plan, 'name')] = text(plan.name) ? null : 'Enter a name.';
    errors[newPlanKey(plan, 'kind')] = plan.kind ? null : 'Choose one.';
    errors[newPlanKey(plan, 'price')] = priceError(plan.price);
    errors[newPlanKey(plan, 'sessions')] = sessionsError(plan.sessions);
    if (hasValidity(plan)) errors[newPlanKey(plan, 'validity')] = validityError(plan.validity);
  });
  return errors;
}

export const hasValidity = (plan) => Number(plan.sessions) > 1;

/** A new plan as koott-b takes it. Its kind always goes along: koott-b guesses none from a name. */
const planBody = (plan, parseValidity) => ({
  name: text(plan.name),
  package_type: plan.kind,
  price: Number(plan.price),
  sessions: Number(plan.sessions),
  ...(hasValidity(plan) && text(plan.validity) && { validity_days: parseValidity(plan.validity) }),
});

/**
 * The changed prices: { price?, packages, deletePlanIds? }. An empty field is never sent. After a refused save the
 * fields start again from what is stored then (TherapistForms), so nothing of that save goes twice.
 */
export function priceBody(v, { parseValidity }) {
  const out = { packages: [] };
  if (!v.prices) return out;
  if (v.prices.own !== null && text(v.price) && text(v.price) !== v.prices.own) out.price = Number(v.price);
  keptRows(v).forEach((plan) => {
    const change = { id: plan.id };
    const [price, sessions] = [text(v[priceKey(plan)]), text(v[sessionsKey(plan)])];
    if (price && price !== plan.saved.price) change.price = Number(price);
    if (sessions && sessions !== plan.saved.sessions) change.sessions = Number(sessions);
    if (Object.keys(change).length > 1) out.packages.push(change);
  });
  (v.newPlans || []).forEach((plan) => out.packages.push(planBody(plan, parseValidity)));
  if (v.removed?.length) out.deletePlanIds = [...v.removed];
  return out;
}

/** Did a save send a price or a plan, or delete one? */
export const sentPrices = (body) => 'price' in body || Boolean(body.deletePlanIds) || (body.packages || []).some((p) => !p.id || 'price' in p || 'sessions' in p);
