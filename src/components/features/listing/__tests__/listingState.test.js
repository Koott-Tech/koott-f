import { BATCH, CHIPS, PANES, buildPanes, eventValue, hasListingFilters, knownSelection, pendingScript, PENDING_ATTR, urlSelection } from '../listingState';

// Story 4.1: the listing's panes (F5), the URL's values kept to what the panes
// offer (EX-11), the analytics label, and the first-paint wait.

const cards = [
  { languages: ['Malayalam', 'English'], expertise: ['anxiety-disorders'], rawTags: ['anxiety'], methods: ['cbt'], modes: ['online'] },
  { languages: ['Malayalam', 'Hindi'], expertise: ['addiction'], rawTags: ['depression'], methods: ['act'], modes: ['online', 'in_person'] },
];
const vocab = {
  condition: [{ value: 'anxiety', label: 'Anxiety', sortOrder: 1, isActive: true }, { value: 'depression', label: 'Depression', sortOrder: 2, isActive: true }],
  expertise: [{ value: 'anxiety-disorders', label: 'Anxiety disorders', sortOrder: 1, isActive: true }, { value: 'addiction', label: 'Addiction', sortOrder: 2, isActive: true }],
  method: [{ value: 'cbt', label: 'CBT', sortOrder: 1, isActive: true }, { value: 'act', label: 'ACT', sortOrder: 2, isActive: true }],
};

test('seven panes in the rail order; four chips; 12 a batch', () => {
  expect(PANES.map((p) => p.label)).toEqual(['Conditions', 'Expertise', 'Approaches', 'Languages', 'Availability', 'Price', 'Mode']);
  expect(CHIPS.map((c) => c.label)).toEqual(['Expertise', 'Language', 'Availability', 'Price']);
  expect(BATCH).toBe(12);
});

test('buildPanes: each pane its options; Expertise ends with "Child & teen"', () => {
  const panes = buildPanes(cards, vocab);
  const by = Object.fromEntries(panes.map((p) => [p.id, p.options.map((o) => o.label)]));
  expect(by.condition).toEqual(['Anxiety', 'Depression']);
  expect(by.expertise).toEqual(['Anxiety disorders', 'Addiction', 'Child & teen']);
  expect(by.approach).toEqual(['CBT', 'ACT']);
  expect(by.language).toEqual(expect.arrayContaining(['Malayalam', 'English', 'Hindi']));
  expect(by.mode).toEqual(['Online', 'In person']);
  expect(by.price.length).toBeGreaterThan(0);
  expect(by.availability.length).toBeGreaterThan(0);
});

test('knownSelection keeps known values (by value or label, any case) and drops the rest', () => {
  const panes = buildPanes(cards, vocab);
  expect(knownSelection({ condition: ['Anxiety', 'ocd'], language: ['malayalam'], expertise: ['child-teen', 'Child & teen'], tab: ['x'] }, panes))
    .toEqual({ condition: ['anxiety'], language: ['Malayalam'], expertise: ['child-teen'] });
  expect(knownSelection({ price: ['nope'] }, panes)).toEqual({});
  expect(knownSelection({}, panes)).toEqual({});
});

test('urlSelection: a concern under Conditions, else under Expertise, else Any', () => {
  const panes = buildPanes(cards, vocab);
  expect(urlSelection({ selection: { condition: ['anxiety'] }, concern: 'anxiety' }, panes)).toEqual({ condition: ['anxiety'] });
  expect(urlSelection({ selection: { condition: ['addiction'] }, concern: 'addiction' }, panes)).toEqual({ expertise: ['addiction'] });
  expect(urlSelection({ selection: { condition: ['grief'] }, concern: 'grief' }, panes)).toEqual({});
  expect(urlSelection({ selection: { language: ['English'] } }, panes)).toEqual({ language: ['English'] });
});

test('eventValue: the labels, "Any" when cleared, at most 60 characters, no markup', () => {
  const panes = buildPanes(cards, vocab);
  expect(eventValue({ condition: ['anxiety', 'depression'] }, 'condition', panes)).toBe('Anxiety, Depression');
  expect(eventValue({}, 'condition', panes)).toBe('Any');
  const long = [{ id: 'x', label: 'X', options: [{ value: 'a', label: `<b>${'a'.repeat(80)}</b>` }] }];
  const v = eventValue({ x: ['a'] }, 'x', long);
  expect(v.length).toBeLessThanOrEqual(60);
  expect(v).not.toMatch(/[<>{}]/);
});

test('hasListingFilters: only the listing\'s own parameters count', () => {
  expect(hasListingFilters('')).toBe(false);
  expect(hasListingFilters('?tab=all&preset=x')).toBe(false);
  expect(hasListingFilters('?language=Malayalam')).toBe(true);
  expect(hasListingFilters('?q=anx')).toBe(true);
  expect(hasListingFilters('?concern=anxiety')).toBe(true);
  expect(hasListingFilters('?q=%20')).toBe(false);
});

test('pendingScript marks <html> for a filtered URL only', () => {
  const run = (search) => {
    const el = { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } };
    new Function('location', 'document', 'URLSearchParams', pendingScript())({ search }, { documentElement: el }, URLSearchParams);
    return PENDING_ATTR in el.attrs;
  };
  expect(run('')).toBe(false);
  expect(run('?tab=1')).toBe(false);
  expect(run('?expertise=child-teen')).toBe(true);
});
