import { withConditions, matchesFilters } from '@/lib/filters/therapistFilters';
import { buildFilterPanes } from '@/components/composites/TherapistFilters/filterConfig';
import { KIT_PEOPLE, KIT_VOCAB } from '@/app/kit/filterKitData';
import { closeTo, describe as say, partsOf } from '../closeTo';

const people = withConditions(KIT_PEOPLE, KIT_VOCAB).map((p) => (p.id === '3' ? { ...p, availability: { today: true } } : p));
const panes = buildFilterPanes(people, KIT_VOCAB);
const count = (sel) => people.filter((c) => matchesFilters(c, sel)).length;

test('Figma C16: a psychiatrist, free today, under ₹500', () => {
  const sel = { type: ['psychiatrists'], availability: ['today'], price: ['under-500'] };
  expect(partsOf(sel, panes).map((p) => p.label)).toEqual(['Psychiatrist', 'Free today', 'Under ₹500']);
  expect(closeTo(sel, '', panes, count).map((r) => [r.title, r.sub, r.selection])).toEqual([
    ['Psychiatrists free today', 'Without the ₹500 limit', { type: ['psychiatrists'], availability: ['today'] }],
    ['Anyone free today', 'All therapist types', { availability: ['today'] }],
  ]);
});

test('what a selection finds, in words', () => {
  expect(say({ language: ['Tamil'] }, panes)).toBe('Anyone who speaks Tamil');
  expect(say({ condition: ['anxiety'], language: ['Tamil'], price: ['under-1500'] }, panes)).toBe('Therapists for anxiety who speak Tamil under ₹1,500');
});

test('nothing near finds anyone: no rows', () => {
  expect(closeTo({ language: ['Tamil'] }, '', panes, () => 0)).toEqual([]);
});
