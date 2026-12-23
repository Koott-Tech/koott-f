// Story 8.2: what a bought plan offers and how its row reads (koott-b f961a98's shapes).
// koott-b checks every rule again; these only choose what to offer.
import {
  isPlanPurchase, planState, planCoversTherapist, planOffersFor, planOfferLabel,
  planSessionsLine, planValidLine, planBookHref, planAsBookingPlan,
} from '@/lib/planPurchases';

const NOW = new Date('2026-12-18T06:00:00.000Z').getTime();
const row = (over) => ({
  id: 'cp1', plan_id: 'plan-1', plan_name: 'Care Pack', total_sessions: 3, remaining_sessions_for_booking: 3,
  expires_at: '2027-02-16T06:00:00.000Z', plan_therapist_types: [], psychologist_id: null, psychologist: null, ...over,
});
const MEERA = { id: 't-1', first_name: 'Meera', last_name: 'Nair', specialist_category: 'clinical-psychologist' };
const ANU = { id: 't-2', first_name: 'Anu', last_name: 'Thomas', specialist_category: 'couples-therapist' };

test('a plan purchase has plan_id; a therapist package has none', () => {
  expect(isPlanPurchase(row())).toBe(true);
  expect(isPlanPurchase({ id: 'k1', package: { name: '6 sessions' } })).toBe(false);
});

test('state: active, expired (end before now), used (nothing left to book)', () => {
  expect(planState(row(), NOW)).toBe('active');
  expect(planState(row({ expires_at: '2026-12-18T05:59:59.000Z' }), NOW)).toBe('expired');
  expect(planState(row({ expires_at: '2026-12-18T06:00:00.000Z' }), NOW)).toBe('active');
  expect(planState(row({ remaining_sessions_for_booking: 0 }), NOW)).toBe('used');
  expect(planState(row({ expires_at: '2020-01-01T00:00:00.000Z', remaining_sessions_for_booking: 0 }), NOW)).toBe('expired');
});

test('offered only where koott-b would take it: unbound and the type covered (empty = any), or bound to this therapist', () => {
  expect(planCoversTherapist(row(), MEERA)).toBe(true);
  expect(planCoversTherapist(row({ plan_therapist_types: ['couples-therapist'] }), MEERA)).toBe(false);
  expect(planCoversTherapist(row({ plan_therapist_types: ['couples-therapist'] }), ANU)).toBe(true);
  expect(planCoversTherapist(row({ psychologist_id: 't-1' }), MEERA)).toBe(true);
  expect(planCoversTherapist(row({ psychologist_id: 't-1' }), ANU)).toBe(false);
  expect(planCoversTherapist(row(), null)).toBe(false);
  const rows = [row(), row({ id: 'cp2', expires_at: '2020-01-01T00:00:00.000Z' }), row({ id: 'cp3', remaining_sessions_for_booking: 0 }), { id: 'k1', package: {} }];
  expect(planOffersFor(rows, MEERA, NOW).map((r) => r.id)).toEqual(['cp1']);
});

test('the lines: "Care Pack · 2 left", "2 of 3 sessions left", "Valid until <India\'s day>"', () => {
  expect(planOfferLabel(row({ remaining_sessions_for_booking: 2 }))).toBe('Care Pack · 2 left');
  expect(planSessionsLine(row({ remaining_sessions_for_booking: 2 }))).toBe('2 of 3 sessions left');
  // 18:45 UTC on 15 Feb is 00:15 on 16 Feb in India.
  expect(planValidLine(row({ expires_at: '2027-02-15T18:45:00.000Z' }))).toBe('Valid until 16 Feb 2027');
  expect(planValidLine(row({ expires_at: null }))).toBe('');
});

test('Book a session: the bound therapist\'s Book with the plan chosen, else the list', () => {
  expect(planBookHref(row())).toBe('/book-malayali-psychologists');
  expect(planBookHref(row({ psychologist_id: 't-1', psychologist: MEERA }))).toBe('/book/meera-nair?package=cp1');
  // Copied from the old system: named by `psychologist` alone; a stored address wins over the name.
  expect(planBookHref(row({ psychologist: { ...MEERA, id: 't-1', slug: null } }))).toBe('/book/meera-nair?package=cp1');
  expect(planBookHref(row({ psychologist: { ...MEERA, id: 't-1', slug: 'dr-meera' } }))).toBe('/book/dr-meera?package=cp1');
});

test('as the booking flow\'s plan: one individual session, nothing to pay', () => {
  expect(planAsBookingPlan(row())).toEqual({ id: 'cp1', name: 'Care Pack', price: 0, package_type: 'individual', session_count: 1, fromPlan: true });
});
