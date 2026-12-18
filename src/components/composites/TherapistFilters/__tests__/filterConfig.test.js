import {
  FILTER_CHIPS, FILTER_PANES, SHEET_SEARCH_HINT, buildFilterPanes, chipToReveal, chipsFor, eventValue, paneForChip,
} from '..';
import { CHIPS, PANES, buildPanes } from '@/components/features/listing/listingState';

// D2.6: the one filter Home and the listing share: F3's chips, the seven panes,
// each chip opening its own pane, and the same pane builder on both pages.

const cards = [
  { id: 'a', languages: ['Malayalam', 'English'], expertise: ['anxiety-disorders'], methods: ['cbt'], modes: ['video'], qualifications: { roles: ['Psychiatrist'], degrees: ['MD'] } },
  { id: 'b', languages: ['Malayalam', 'Hindi'], expertise: [], methods: [], modes: ['audio'] },
];
const vocab = {
  expertise: [{ value: 'anxiety-disorders', label: 'Anxiety disorders', sortOrder: 1, isActive: true }],
  method: [{ value: 'cbt', label: 'CBT', sortOrder: 1, isActive: true }],
};

test('F3 chips after Filters: Concerns · Expertise · Language · Availability', () => {
  expect(FILTER_CHIPS.map((c) => c.label)).toEqual(['Concerns', 'Expertise', 'Language', 'Availability']);
});

test('the sheet has the listing\'s seven panes, in rail order', () => {
  expect(FILTER_PANES.map((p) => p.label)).toEqual(['Concerns', 'Expertise', 'Approaches', 'Languages', 'Availability', 'Price', 'Mode']);
  expect(FILTER_PANES.map((p) => p.id)).toEqual(['expertise', 'qualification', 'approach', 'language', 'availability', 'price', 'mode']);
});

test('each chip opens its own pane (Concerns → expertise, Expertise → qualification)', () => {
  const ids = FILTER_PANES.map((p) => p.id);
  FILTER_CHIPS.forEach((c) => expect(ids).toContain(paneForChip(c.id)));
  expect(paneForChip('expertise')).toBe('expertise');
  expect(paneForChip('qualification')).toBe('qualification');
  expect(paneForChip('language')).toBe('language');
  expect(paneForChip('availability')).toBe('availability');
});

test('"Filters" (null) and an unknown chip open the whole sheet', () => {
  expect(paneForChip(null)).toBeNull();
  expect(paneForChip(undefined)).toBeNull();
  expect(paneForChip('price')).toBeNull();
});

test('chipsFor counts each chip\'s pane', () => {
  const chips = chipsFor({ expertise: ['a', 'b'], qualification: ['role-psychiatrist'], price: ['2000-plus'] });
  expect(chips.map((c) => [c.id, c.count])).toEqual([['expertise', 2], ['qualification', 1], ['language', 0], ['availability', 0]]);
  expect(chipsFor(undefined).every((c) => c.count === 0)).toBe(true);
});

test('chipToReveal: the first chip an Apply turned on; none for a pane without a chip or a cleared one', () => {
  expect(chipToReveal(['price', 'language'], { price: ['x'], language: ['Hindi'] })?.id).toBe('language');
  expect(chipToReveal(['price'], { price: ['x'] })).toBeNull();
  expect(chipToReveal(['language'], {})).toBeNull();
});

test('buildFilterPanes: every pane with its options; Concerns ends with Child & teen', () => {
  const panes = buildFilterPanes(cards, vocab);
  expect(panes.map((p) => p.id)).toEqual(FILTER_PANES.map((p) => p.id));
  const by = Object.fromEntries(panes.map((p) => [p.id, p.options]));
  expect(by.expertise.map((o) => o.label)).toEqual(['Anxiety disorders', 'Child & teen']);
  expect(by.qualification.map((o) => o.label)).toEqual(expect.arrayContaining(['Psychiatrist', 'MD']));
  expect(by.language.map((o) => o.label)).toEqual(['Malayalam', 'English', 'Hindi']);
  expect(by.price.length).toBeGreaterThan(0);
  expect(by.availability.length).toBeGreaterThan(0);
  // No vocabulary at all still gives every pane.
  expect(buildFilterPanes(cards, null).map((p) => p.id)).toEqual(FILTER_PANES.map((p) => p.id));
});

test('the listing reads the very same config', () => {
  expect(PANES).toBe(FILTER_PANES);
  expect(CHIPS).toBe(FILTER_CHIPS);
  expect(buildPanes).toBe(buildFilterPanes);
});

test('eventValue: labels, "Any" when cleared', () => {
  const panes = buildFilterPanes(cards, vocab);
  expect(eventValue({ language: ['Hindi'] }, 'language', panes)).toBe('Hindi');
  expect(eventValue({}, 'language', panes)).toBe('Any');
  expect(SHEET_SEARCH_HINT).toBe('Search for therapists');
});
