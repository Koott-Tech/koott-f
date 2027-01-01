import {
  FILTER_CHIPS, FILTER_PANES, buildFilterPanes, chipToReveal, chipsFor, chosenText, eventValue, optionName, shownOptions, tabsOf,
} from '..';
import { CHIPS, PANES, buildPanes } from '@/components/features/listing/listingState';

// D2.6, 31 Dec design: the one filter Home and the listing share: its panes, the row's
// pills, the sheet's tabs, and the same pane builder on both pages.

const cards = [
  { id: 'a', languages: ['Malayalam', 'English'], expertise: ['anxiety-disorders', 'stress-management'], rawTags: ['ocd', 'Anxiety and stress'], methods: ['cbt'], modes: ['online'], price: 749, qualifications: { roles: ['Psychiatrist'], degrees: ['MD'] } },
  { id: 'b', languages: ['Malayalam', 'Hindi'], expertise: [], rawTags: [], methods: [], modes: ['online'], price: 2999 },
];
const row = (value, label, conditions) => ({ value, label, sortOrder: 1, isActive: true, ...(conditions ? { conditions } : {}) });
const vocab = {
  condition: [row('stress', 'Stress'), row('anxiety', 'Anxiety'), row('ocd', 'OCD'), row('bipolar', 'Bipolar disorder')],
  expertise: [
    row('anxiety-disorders', 'Anxiety disorders', ['anxiety', 'ocd']), row('anger-management', 'Anger management', ['anger']),
    row('stress-management', 'Stress management', ['stress']),
  ],
  method: [row('act', 'ACT therapy'), row('cbt', 'Cognitive behavioural therapy')],
};
const panes = buildFilterPanes(cards, vocab);
const by = Object.fromEntries(panes.map((p) => [p.id, p]));
const names = (id) => shownOptions(by[id]).map(optionName);

test('the row\'s pills after the therapist type, and the sheet\'s tabs, in Figma\'s order', () => {
  expect(FILTER_CHIPS.map((c) => c.label)).toEqual(['Expertise', 'Language', 'Availability', 'Price']);
  expect(tabsOf(panes).map((t) => t.label)).toEqual(['Therapist type', 'Conditions', 'Expertise', 'Approaches', 'Languages', 'Availability', 'Price']);
  expect(tabsOf(panes).find((t) => t.id === 'availability').panes.map((p) => p.id)).toEqual(['availability', 'mode']);
});

test('only what some therapist has is listed, under Figma\'s names; the vocabulary\'s own label stays', () => {
  expect(names('type')).toEqual(['Psychiatrist']);
  expect(names('condition')).toEqual(['Anxiety', 'OCD']); // not stress (everyday), not bipolar (nobody)
  expect(names('expertise')).toEqual(['Stress']); // anxiety disorders is under Conditions; anger and child & teen: nobody
  expect(names('approach')).toEqual(['CBT']);
  expect(names('language')).toEqual(['Malayalam', 'English', 'Hindi']);
  expect(names('mode')).toEqual(['Video call']);
  const stress = by.expertise.options.find((o) => o.value === 'stress-management');
  expect(stress).toMatchObject({ label: 'Stress management', short: 'Stress', icon: '/design/koott/icon-stress.svg', words: ['stress'] });
  expect(by.price.bounds).toEqual({ min: 749, max: 2999 });
  expect(by.price.accepts('749-1300')).toBe(true);
  expect(by.price.accepts('cheap')).toBe(false);
});

test('a hidden option shows while it is chosen', () => {
  expect(shownOptions(by.expertise, ['anger-management']).map((o) => o.value)).toEqual(['stress-management', 'anger-management']);
});

test('no cards yet, or no vocabulary: every pane, nothing hidden', () => {
  expect(buildFilterPanes(cards, null).map((p) => p.id)).toEqual(FILTER_PANES.map((p) => p.id));
  const all = Object.fromEntries(buildFilterPanes([], vocab).map((p) => [p.id, shownOptions(p).length]));
  expect(all.type).toBe(8);
  expect(all.condition).toBe(3);
});

test('without a condition vocabulary, the conditions the Expertise rows stand for', () => {
  const pane = buildFilterPanes(cards, { expertise: vocab.expertise }).find((p) => p.id === 'condition');
  expect(shownOptions(pane).map((o) => o.value)).toEqual(['anxiety', 'ocd']);
});

test('chosenText and chipsFor: the choice in place of the name, "+1" for more (D7)', () => {
  const applied = { expertise: ['stress-management', 'anger-management'], language: ['Hindi'], mode: ['online'], price: ['749-1300'] };
  expect(chipsFor(applied, panes)).toEqual([
    { id: 'expertise', label: 'Expertise', text: 'Stress +1', on: true },
    { id: 'language', label: 'Language', text: 'Hindi', on: true },
    { id: 'availability', label: 'Availability', text: 'Video call', on: true },
    { id: 'price', label: 'Price', text: '₹749 – ₹1,300', on: true },
  ]);
  expect(chipsFor({}, panes).map((c) => c.text)).toEqual(['Expertise', 'Language', 'Availability', 'Price']);
  expect(chosenText(panes, 'type', { type: ['psychiatrists'] })).toBe('Psychiatrist');
});

test('chipToReveal: the first pill an Apply turned on; none for one without a pill or a cleared one', () => {
  expect(chipToReveal(['condition', 'language'], { condition: ['ocd'], language: ['Hindi'] })?.id).toBe('language');
  expect(chipToReveal(['type', 'language'], { type: ['psychiatrists'], language: ['Hindi'] })?.id).toBe('type');
  expect(chipToReveal(['condition'], { condition: ['ocd'] })).toBeNull();
  expect(chipToReveal(['language'], {})).toBeNull();
});

test('the listing reads the very same config', () => {
  expect(PANES).toBe(FILTER_PANES);
  expect(CHIPS).toBe(FILTER_CHIPS);
  expect(buildPanes).toBe(buildFilterPanes);
});

test('eventValue: the vocabulary\'s labels, "Any" when cleared', () => {
  expect(eventValue({ expertise: ['stress-management'] }, 'expertise', panes)).toBe('Stress management');
  expect(eventValue({ price: ['749-1300'] }, 'price', panes)).toBe('₹749 – ₹1,300');
  expect(eventValue({}, 'language', panes)).toBe('Any');
});
