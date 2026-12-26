// HR suggests a price, Admin approves it (story 5.3): koott-b's answers as the ticket
// story-operations-keeps-its-daily-tools.md words them (migration 0096).
//   GET  /admin/price-suggestions?status=open|decided|all&page&limit
//   POST /admin/price-suggestions/:id/approve | /refuse
// Decisions are kept in state.priceSuggestions. Nothing here is a real person.

const HR = { id: '9f1e0000-0000-4000-8000-000000000001', name: 'Test HR' };
const ADMIN = { id: '9f1e0000-0000-4000-8000-000000000002', name: 'Test Admin' };
const row = (n, over) => ({
  id: `7d0c0000-0000-4000-8000-00000000000${n}`,
  kind: 'therapist_price', status: 'open', outdated: false,
  therapist: { id: `1a2b0000-0000-4000-8000-00000000000${n}`, name: 'Tara Sample' }, plan: null,
  old_price: 1500, new_price: 1800, old_sessions: null, new_sessions: null, psychiatry: null, switches_off: [], also_changes: [],
  suggested_by: HR, suggested_at: `2026-12-08T0${9 - n}:00:00.000Z`, decided_by: null, decided_at: null, replaces: null,
  ...over,
});

export const PRICE_SUGGESTIONS = [
  row(1, { also_changes: [{ id: 'pl-1', name: 'Single Session', old: 1500, new: 1800 }], replaces: { id: '7d0c0000-0000-4000-8000-000000000009', new_price: 1700, psychiatry: null, suggested_by: HR, suggested_at: '2026-12-07T08:00:00.000Z' } }),
  row(2, {
    kind: 'plan_price', therapist: { id: '1a2b0000-0000-4000-8000-000000000002', name: 'Vikram Example' },
    plan: { id: 'pl-2', name: '6 sessions', for_couple: false, validity_days: 90 }, old_price: 8100, new_price: 9600, old_sessions: 6, new_sessions: 6,
  }),
  row(3, {
    kind: 'psychiatry_prices', therapist: { id: '1a2b0000-0000-4000-8000-000000000003', name: 'Leena Placeholder' }, old_price: null, new_price: null,
    psychiatry: { old: { price15: 700, price30: null, bundles: [] }, new: { price15: 800, price30: 1400, bundles: [{ sessions: 3, price: 2300 }] } },
    switches_off: [{ id: 'pl-7', name: 'Therapy 6', sessions: 6, price: 8100 }, { id: 'pl-8', name: '6 × 15 min', sessions: 6, price: 4000 }],
  }),
  row(4, {
    kind: 'new_plan', therapist: { id: '1a2b0000-0000-4000-8000-000000000004', name: 'Omar Sample' },
    plan: { id: null, name: 'Couple 3', for_couple: true, validity_days: 60 }, old_price: null, new_price: 6000, old_sessions: null, new_sessions: 3,
  }),
  row(5, { outdated: true, therapist: { id: '1a2b0000-0000-4000-8000-000000000005', name: 'Nisha Example' } }),
  row(6, { status: 'approved', decided_by: ADMIN, decided_at: '2026-12-08T04:00:00.000Z', therapist: { id: '1a2b0000-0000-4000-8000-000000000006', name: 'Kiran Sample' } }),
];

const rowsOf = (state) => { state.priceSuggestions ||= structuredClone(PRICE_SUGGESTIONS); return state.priceSuggestions; };

export function priceSuggestions(ctx) {
  const status = ctx.query.status || 'open';
  const page = Number(ctx.query.page) || 1;
  const limit = Number(ctx.query.limit) || 50;
  const all = rowsOf(ctx.state).filter((s) => status === 'all' || (s.status === 'open') === (status === 'open'));
  return { suggestions: all.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: all.length, totalPages: Math.max(1, Math.ceil(all.length / limit)) } };
}

export const PRICE_CHANGED = 'The price has changed since this was suggested, so it was not approved. Nothing was changed. Please refuse it, or ask for a new suggestion.';
export const PLANS_CHANGED = 'The plans that this switches off have changed. Nothing was approved. Please reload the page and look again.';
export const APPROVED = 'Approved. The new price counts from now on.';
export const REFUSED = 'Refused. The price stays as it is.';

export const decideSuggestion = (action) => (ctx) => {
  const s = rowsOf(ctx.state).find((x) => x.id === ctx.params.id);
  if (!s) return ctx.raw(404, { success: false, code: 'SUGGESTION_GONE', message: 'This suggestion is no longer there. Please reload the page.' });
  if (s.status !== 'open') return ctx.raw(409, { success: false, code: 'SUGGESTION_DECIDED', message: 'Someone already decided this suggestion, or a newer one took its place. Please reload the page.' });
  if (action === 'approve' && s.outdated) return ctx.raw(409, { success: false, code: 'PRICE_CHANGED', message: PRICE_CHANGED });
  const off = action === 'approve' ? s.switches_off : [];
  const seen = ctx.body?.switches_off || [];
  if (action === 'approve' && (seen.length !== off.length || off.some((p) => !seen.includes(p.id)))) return ctx.raw(409, { success: false, code: 'PLANS_CHANGED', message: PLANS_CHANGED });
  Object.assign(s, { status: action === 'approve' ? 'approved' : 'refused', outdated: false, decided_by: ADMIN, decided_at: '2026-12-08T10:00:00.000Z', switches_off: [], also_changes: [] });
  const words = off.length ? ` ${off.length} plan${off.length === 1 ? ' was' : 's were'} switched off.` : '';
  return ctx.raw(200, { success: true, message: action === 'approve' ? APPROVED + words : REFUSED, data: { suggestion: s, switched_off: off.length } });
};
