import { applySelection, countMatches, groupsInUse, hardestToMatch, settleSelection, withValues } from '../selection';
import { inPriceBands, priceBounds, priceEnds, priceFromEnds, priceLabel, priceStops, settlePrices } from '../priceBands';
import { matchesFilters, withConditions } from '../therapistFilters';
import { typeOfQualification, typeOptions } from '../therapistTypes';

// 31 Dec design, section D: one selection for the row, the sheet and the search.

const PSYCHIATRIST = { qualifications: { roles: ['Psychiatrist'], degrees: [] }, rawTags: [], expertise: ['anxiety-disorders'], languages: ['Tamil'], price: 1500 };
const CHILD = { qualifications: { roles: [], degrees: [] }, specialist: 'child_specialist', rawTags: [], expertise: [], languages: ['Malayalam'], price: 900 };

test('groupsInUse counts filters, not ticks; Availability and How you meet are one', () => {
  expect(groupsInUse({})).toBe(0);
  expect(groupsInUse({ expertise: ['a', 'b'], availability: ['today'], mode: ['online'], qualification: ['degree-md'] })).toBe(3);
});

test('applySelection: one-choice keys are replaced, the others added to', () => {
  const now = { type: ['psychiatrists'], expertise: ['a'], price: ['under-1000'] };
  expect(applySelection(now, { type: ['clinical-psychologist'], expertise: ['b', 'a'], price: ['2000-plus'], language: ['Tamil'] }))
    .toEqual({ type: ['clinical-psychologist'], expertise: ['a', 'b'], price: ['2000-plus'], language: ['Tamil'] });
  expect(applySelection({ qualification: ['degree-md'] }, { type: ['psychiatrists'] })).toEqual({ type: ['psychiatrists'] });
  expect(applySelection(now, {})).toEqual(now);
});

test('settleSelection: one older role is the therapist type; prices that meet are one range', () => {
  expect(settleSelection({ qualification: ['role-psychiatrist'] })).toEqual({ type: ['psychiatrists'] });
  expect(settleSelection({ qualification: ['role-psychiatrist', 'degree-md'] })).toEqual({ qualification: ['role-psychiatrist', 'degree-md'] });
  expect(settleSelection({ price: ['1000-1499', 'under-1000'] })).toEqual({ price: ['under-1500'] });
  expect(typeOfQualification('degree-md')).toBeNull();
  expect(withValues({ language: ['Tamil'] }, 'language', [])).toEqual({});
});

test('type: the role pages\' rule (role, or category)', () => {
  expect(matchesFilters(PSYCHIATRIST, { type: ['psychiatrists'] })).toBe(true);
  expect(matchesFilters(CHILD, { type: ['psychiatrists'] })).toBe(false);
  expect(matchesFilters(CHILD, { type: ['child-psychologists'] })).toBe(true);
  expect(typeOptions([PSYCHIATRIST]).filter((o) => !o.hidden).map((o) => o.value)).toEqual(['psychiatrists']);
});

test('withConditions: a condition also finds who has the expertise that stands for it', () => {
  const [card] = withConditions([PSYCHIATRIST], { expertise: [{ value: 'anxiety-disorders', conditions: ['anxiety', 'panic-attacks'] }] });
  expect(matchesFilters(card, { condition: ['panic-attacks'] })).toBe(true);
  expect(matchesFilters(card, { condition: ['ocd'] })).toBe(false);
});

test('countMatches with the page\'s availability and search', () => {
  const cards = [PSYCHIATRIST, CHILD];
  expect(countMatches(cards, {})).toBe(2);
  expect(countMatches(cards, { availability: ['today'] }, { availabilityOf: (c) => ({ today: c === CHILD }) })).toBe(1);
  expect(countMatches(cards, {}, { also: () => false })).toBe(0);
});

test('hardestToMatch: dropping it finds the most; equal, the rarest alone', () => {
  const count = (s) => countMatches([PSYCHIATRIST, CHILD, CHILD], s);
  expect(hardestToMatch({ language: ['Tamil'], price: ['under-1000'] }, count)).toBe('language');
  expect(hardestToMatch({ type: ['geriatric-specialist'], language: ['Malayalam'], price: ['under-1000'] }, count)).toBe('type');
  expect(hardestToMatch({}, count)).toBeNull();
});

test('price values are ranges, both ends inclusive', () => {
  expect(inPriceBands(1499, ['under-1500'])).toBe(true);
  expect(inPriceBands(1500, ['under-1500'])).toBe(false);
  expect(inPriceBands(1500, ['749-1500'])).toBe(true);
  expect(inPriceBands(1500, ['nonsense'])).toBe(false);
  expect(settlePrices(['under-1000', '2000-plus', 'nope'])).toEqual(['under-1000', '2000-plus']);
  expect(['under-1500', '2000-plus', '1000-1499'].map(priceLabel)).toEqual(['Under ₹1,500', '₹2,000 and above', '₹1,000 – ₹1,499']);
});

test('the slider and the quick limits agree', () => {
  const bounds = priceBounds([{ price: 749 }, { price: 2999 }, { price: 0 }]);
  expect(bounds).toEqual({ min: 749, max: 2999 });
  expect(priceStops(bounds).slice(0, 3)).toEqual([749, 800, 900]);
  expect(priceStops(bounds).slice(-2)).toEqual([2900, 2999]);
  expect(priceEnds(['under-1500'], bounds)).toEqual({ from: 749, to: 1500 });
  expect(priceEnds([], bounds)).toEqual({ from: 749, to: 2999 });
  expect(priceFromEnds({ from: 749, to: 1500 }, bounds)).toBe('under-1500');
  expect(priceFromEnds({ from: 749, to: 1300 }, bounds)).toBe('749-1300');
  expect(priceFromEnds({ from: 2000, to: 2999 }, bounds)).toBe('2000-plus');
  expect(priceFromEnds({ from: 749, to: 2999 }, bounds)).toBeNull();
  expect(priceBounds([{ price: 900 }])).toBeNull();
});
