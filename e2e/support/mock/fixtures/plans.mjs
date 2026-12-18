// Plans (story 8.1), in koott-b 8.1-B's shapes (koott-b controllers/plansController,
// services/planService; migration 0047):
//
//   GET  /plans                    { ready, plans: [public plan] }: on sale only, in sort order
//   GET  /admin/plans              { plans: [StaffPlan] }: every status, sort order then created
//   POST /admin/plans              201 { plan }
//   PUT  /admin/plans/:id          { plan, changed }
//   POST /admin/plans/:id/retire   { plan, changed }
//   400 { success: false, message, code: 'INVALID_PLAN' | 'PLAN_SLUG_TAKEN', field }, 404 PLAN_NOT_FOUND
//   GET  /admin/tags               { tags, ready }: every kind, inactive rows too (the type tags plans pick from)
//
// The six on-sale plans are 0047's seed: what /plans-pricing showed before 8.1
// (the old src/data/pricingPlans.js PRICING_PLANS), word for word, so the page
// renders exactly as it did. Slugs: single-session, three-session-pack,
// well-being, well-being-plus, wellbeing, wellbeing-plus. The staff list adds a
// draft (e2e-family-pack) and a retired plan (e2e-old-starter-pack): made-up
// test data, never on the public list. Writes are kept in the mock instance's
// state, and the public list answers from it, so a journey sees its own changes;
// nothing writes on the pages the gate opens.

const SEEDED_AT = '2026-12-12T09:00:00.000Z';

const plan = (id, sortOrder, fields) => ({
  id,
  kind: 'package',
  price: null,
  unit: '',
  note: '',
  features: [],
  highlight: false,
  session_count: null,
  validity_days: null,
  therapist_types: [],
  status: 'on_sale',
  sort_order: sortOrder,
  created_at: SEEDED_AT,
  updated_at: SEEDED_AT,
  updated_by: null,
  ...fields,
});

/** The seed: 0047's six on sale, then the test-only draft and retired plans. */
export const SEED_PLANS = () => [
  plan('5b0c3a1e-0001-4a00-8000-000000000001', 10, {
    slug: 'single-session', name: 'Single Session', kind: 'per_session', price: 749, unit: 'per session', note: '50 minute session',
    features: ['Counselling or Psychotherapy', 'One 50-minute session', 'Choose your own therapist'],
  }),
  plan('5b0c3a1e-0002-4a00-8000-000000000002', 20, {
    slug: 'three-session-pack', name: '3 Session Pack', note: 'Three sessions',
    features: ['Three counselling sessions', 'Use them at your own pace'], session_count: 3,
  }),
  plan('5b0c3a1e-0003-4a00-8000-000000000003', 30, {
    slug: 'well-being', name: 'Well being', price: 4999, note: 'Valid for 45 days',
    features: ['With a junior psychologist', 'Valid for 45 days', 'Koottukaari'], validity_days: 45,
  }),
  plan('5b0c3a1e-0004-4a00-8000-000000000004', 40, {
    slug: 'well-being-plus', name: 'Well Being +', price: 7499, note: 'Valid for 90 days',
    features: ['Valid for 90 days', 'Koottukaari'], validity_days: 90,
  }),
  plan('5b0c3a1e-0005-4a00-8000-000000000005', 50, {
    slug: 'wellbeing', name: 'Wellbeing', price: 6999, note: 'Valid for 45 days',
    features: ['With a junior psychologist', 'Valid for 45 days', 'Koottukaari +'], highlight: true, validity_days: 45,
  }),
  plan('5b0c3a1e-0006-4a00-8000-000000000006', 60, {
    slug: 'wellbeing-plus', name: 'Wellbeing +', price: 9999, note: 'Valid for 90 days',
    features: ['With a senior psychologist', 'Valid for 90 days', 'Koottukaari +'], validity_days: 90,
  }),
  plan('5b0c3a1e-0007-4a00-8000-000000000007', 70, {
    slug: 'e2e-family-pack', name: 'Family Pack (e2e)', price: 12000, note: 'Valid for 120 days',
    features: ['Four sessions', 'For two people'], session_count: 4, validity_days: 120,
    therapist_types: ['counselling-psychologist'], status: 'draft',
  }),
  plan('5b0c3a1e-0008-4a00-8000-000000000008', 80, {
    slug: 'e2e-old-starter-pack', name: 'Starter Pack (e2e)', price: 1999, note: 'Valid for 30 days',
    features: ['Two sessions'], session_count: 2, validity_days: 30, status: 'retired',
  }),
];

/** The public fields (planService.PUBLIC_FIELDS) and the staff-only ones. */
const PUBLIC_FIELDS = ['slug', 'name', 'kind', 'price', 'unit', 'note', 'features', 'highlight', 'session_count', 'validity_days'];

/** planService.missingForSale: what a package lacks, in order; [] for per-session. */
export function missingForSale(p) {
  if (p.kind !== 'package') return [];
  const out = [];
  if (!(Number(p.price) > 0)) out.push('price');
  if (!p.session_count) out.push('sessions');
  if (!p.validity_days) out.push('validity');
  return out;
}

/** planService.isBuyable: an on-sale package with a price above 0, sessions and a validity. */
export const isBuyable = (p) => p.status === 'on_sale' && p.kind === 'package' && missingForSale(p).length === 0;

const publicPlan = (p) => ({ ...Object.fromEntries(PUBLIC_FIELDS.map((k) => [k, p[k]])), buyable: isBuyable(p) });
const staffPlan = (p) => ({ ...p, buyable: isBuyable(p), missing: missingForSale(p) });

const ordered = (rows) => [...rows].sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));

/** The plans this mock instance holds (seeded on first use). */
const stored = (state) => {
  if (!state.plans) state.plans = SEED_PLANS();
  return state.plans;
};

/**
 * Story 8.2: plans that can be bought (made-up test data, never in the seed), on
 * the public list only while the `buyablePlans` switch is on (PUT /__switch on the
 * HTTP mock the Next server reads, `api.state.switches` in a journey's browser
 * mock). They come after the six seeded plans, so the seeded cards and their order
 * are the same with the switch on or off.
 *
 *   e2e-care-pack     ₹4,500, 3 sessions, 60 days, any therapist (buyable)
 *   e2e-couples-pack  ₹6,000, 2 sessions, 30 days, couples therapists only (buyable)
 */
export const BUYABLE_PLANS = () => [
  plan('5b0c3a1e-0009-4a00-8000-000000000009', 90, {
    slug: 'e2e-care-pack', name: 'Care Pack (e2e)', price: 4500, note: 'Valid for 60 days',
    features: ['Three sessions with one therapist', 'Valid for 60 days'], session_count: 3, validity_days: 60,
  }),
  plan('5b0c3a1e-0010-4a00-8000-000000000010', 100, {
    slug: 'e2e-couples-pack', name: 'Couples Pack (e2e)', price: 6000, note: 'Valid for 30 days',
    features: ['Two sessions', 'With a couples therapist'], session_count: 2, validity_days: 30,
    therapist_types: ['couples-therapist'],
  }),
];

/** Every plan this instance knows: its stored plans, and the buyable ones while the switch is on. */
export const knownPlans = (state = {}) => [...stored(state), ...(state.switches?.buyablePlans ? BUYABLE_PLANS() : [])];

/** GET /plans */
export const publicPlans = (state = {}) => ({
  plans: ordered(knownPlans(state).filter((p) => p.status === 'on_sale')).map(publicPlan),
  ready: true,
});

/** A plan by slug or id, as koott-b's planPurchaseService.findPlan reads it (any status), or null. */
export const findPlan = (state, key) => knownPlans(state).find((p) => p.slug === key || p.id === key) || null;

/** GET /admin/plans */
export const adminPlans = (state = {}) => ({ plans: ordered(stored(state)).map(staffPlan) });

/** The 0020 `type` tags (koott-b's seed): what therapist_types may hold. */
export const TYPE_TAGS = [
  ['clinical-psychologist', 'Clinical Psychologist'],
  ['counselling-psychologist', 'Counselling Psychologist'],
  ['consultant-psychologist', 'Consultant Psychologist'],
  ['senior-psychologist', 'Senior Psychologist'],
  ['child-psychologist', 'Child & Adolescent Psychologist'],
  ['couples-therapist', 'Couples Therapist'],
  ['psychiatrist', 'Psychiatrist'],
  ['rehabilitation', 'Rehabilitation Psychologist'],
].map(([value, label], i) => ({ value, label, sortOrder: (i + 1) * 10, isActive: true }));

/** GET /admin/tags (every kind; only `type` matters to plans). */
export const adminTags = () => ({
  tags: { condition: [], language: [], method: [], type: TYPE_TAGS, mode: [], expertise: [], employment: [] },
  ready: true,
});

/* ------------------------------------------------------------------ writes */

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const invalid = (ctx, field, message) => ctx.raw(400, { success: false, message, code: 'INVALID_PLAN', field });
const blank = (v) => v === null || v === undefined || v === '';

/** planService.validatePlan, the rules a journey can reach. Returns { value } or a 400. */
function check(ctx, body, { partial }) {
  const b = body && typeof body === 'object' ? body : {};
  const value = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(b, k);
  if (!partial || has('name')) {
    if (blank(String(b.name ?? '').trim())) return invalid(ctx, 'name', 'Name is required.');
    value.name = String(b.name).trim();
  }
  if (!partial || has('slug')) {
    const slug = String(b.slug ?? '').trim();
    if (!slug) return invalid(ctx, 'slug', 'Slug is required.');
    if (!SLUG_RE.test(slug)) return invalid(ctx, 'slug', 'Slug may use lower-case letters, digits and single hyphens.');
    value.slug = slug;
  }
  if (!partial || has('kind')) {
    if (!['per_session', 'package'].includes(b.kind)) return invalid(ctx, 'kind', 'Kind must be per_session or package.');
    value.kind = b.kind;
  }
  if (has('status')) {
    if (!['draft', 'on_sale', 'retired'].includes(b.status)) return invalid(ctx, 'status', 'Status must be draft, on_sale or retired.');
    value.status = b.status;
  }
  if (has('price')) {
    if (blank(b.price)) value.price = null;
    else {
      const n = Number(b.price);
      if (!Number.isFinite(n) || n < 0) return invalid(ctx, 'price', 'Price must be 0 or more.');
      value.price = Math.round(n * 100) / 100;
    }
  }
  for (const [k, message] of [['session_count', 'Sessions must be a whole number, 1 or more.'], ['validity_days', 'Validity must be a whole number of days, 1 or more.']]) {
    if (!has(k)) continue;
    if (blank(b[k])) { value[k] = null; continue; }
    const n = Number(b[k]);
    if (!Number.isInteger(n) || n < 1) return invalid(ctx, k, message);
    value[k] = n;
  }
  for (const k of ['unit', 'note']) if (has(k)) value[k] = String(b[k] ?? '').trim();
  if (has('features')) {
    if (!Array.isArray(b.features)) return invalid(ctx, 'features', 'Features must be a list of lines.');
    value.features = b.features.map((f) => String(f).trim()).filter(Boolean);
  }
  if (has('highlight')) {
    if (typeof b.highlight !== 'boolean') return invalid(ctx, 'highlight', 'Highlight must be true or false.');
    value.highlight = b.highlight;
  }
  if (has('therapist_types')) {
    if (!Array.isArray(b.therapist_types)) return invalid(ctx, 'therapist_types', 'Therapist types must be a list of type tags.');
    if (b.therapist_types.some((t) => !TYPE_TAGS.some((r) => r.value === t))) {
      return invalid(ctx, 'therapist_types', 'Unknown therapist type. Pick types from the tag list.');
    }
    value.therapist_types = [...b.therapist_types];
  }
  if (has('sort_order')) {
    const n = Number(b.sort_order);
    if (!Number.isInteger(n)) return invalid(ctx, 'sort_order', 'Order must be a whole number.');
    value.sort_order = n;
  }
  return { value };
}

const slugTaken = (ctx) => ctx.raw(400, { success: false, message: 'That slug is already used by another plan.', code: 'PLAN_SLUG_TAKEN', field: 'slug' });
const planNotFound = (ctx) => ctx.raw(404, { success: false, message: 'Plan not found.', code: 'PLAN_NOT_FOUND' });
const now = () => new Date().toISOString();

/** koott-b's revalidateAfter(['plans']): after a 2xx write it POSTs { tags: ['plans'] } to koott-f; kept here so a test can send it on. */
const revalidated = (ctx) => {
  ctx.state.revalidations = [...(ctx.state.revalidations || []), { tags: ['plans'] }];
};

/** POST /admin/plans */
export function createPlan(ctx) {
  const rows = stored(ctx.state);
  const out = check(ctx, ctx.body, { partial: false });
  if (!out.value) return out;
  if (rows.some((p) => p.slug === out.value.slug)) return slugTaken(ctx);
  const last = rows.reduce((m, p) => Math.max(m, p.sort_order), 0);
  const row = plan(`5b0c3a1e-${String(rows.length + 1).padStart(4, '0')}-4a00-8000-${String(Date.now()).slice(-12).padStart(12, '0')}`, last + 10, {
    status: 'draft', ...out.value, created_at: now(), updated_at: now(), updated_by: 'e2e-admin',
  });
  rows.push(row);
  revalidated(ctx);
  return ctx.raw(201, { success: true, message: 'Plan added', data: { plan: staffPlan(row) } });
}

/** PUT /admin/plans/:id */
export function updatePlan(ctx) {
  const rows = stored(ctx.state);
  const row = rows.find((p) => p.id === ctx.params.id);
  if (!row) return planNotFound(ctx);
  const out = check(ctx, ctx.body, { partial: true });
  if (!out.value) return out;
  if (out.value.slug && out.value.slug !== row.slug && rows.some((p) => p.slug === out.value.slug)) return slugTaken(ctx);
  const changed = Object.entries(out.value).some(([k, v]) => JSON.stringify(row[k]) !== JSON.stringify(v));
  if (changed) Object.assign(row, out.value, { updated_at: now(), updated_by: 'e2e-admin' });
  revalidated(ctx);
  return ctx.raw(200, { success: true, message: changed ? 'Plan saved' : 'Nothing changed', data: { plan: staffPlan(row), changed } });
}

/** POST /admin/plans/:id/retire */
export function retirePlan(ctx) {
  const row = stored(ctx.state).find((p) => p.id === ctx.params.id);
  if (!row) return planNotFound(ctx);
  const changed = row.status !== 'retired';
  if (changed) Object.assign(row, { status: 'retired', updated_at: now(), updated_by: 'e2e-admin' });
  revalidated(ctx);
  return ctx.raw(200, { success: true, message: 'Plan retired', data: { plan: staffPlan(row), changed } });
}
