import { BATCH, CHIPS, PANES, buildPanes, expertiseForConditions, eventValue, hasListingFilters, knownSelection, pendingScript, PENDING_ATTR, urlSelection } from '../listingState';

// Story 4.1: the listing's panes (F5), the URL's values kept to what the panes
// offer (EX-11), the analytics label, and the first-paint wait.

const cards = [
  { languages: ['Malayalam', 'English'], expertise: ['anxiety-disorders'], rawTags: ['anxiety'], methods: ['cbt'], modes: ['online'], qualifications: { roles: ['Psychiatrist'], degrees: ['MD', 'MBBS'] } },
  { languages: ['Malayalam', 'Hindi'], expertise: ['addiction'], rawTags: ['depression'], methods: ['act'], modes: ['online', 'in_person'], qualifications: { roles: [], degrees: [] } },
];
const vocab = {
  condition: [{ value: 'anxiety', label: 'Anxiety', sortOrder: 1, isActive: true }, { value: 'depression', label: 'Depression', sortOrder: 2, isActive: true }],
  expertise: [
    { value: 'anxiety-disorders', label: 'Anxiety disorders', sortOrder: 1, isActive: true, conditions: ['anxiety', 'panic-attacks'] },
    { value: 'addiction', label: 'Addiction', sortOrder: 2, isActive: true, conditions: ['addiction'] },
  ],
  method: [{ value: 'cbt', label: 'CBT', sortOrder: 1, isActive: true }, { value: 'act', label: 'ACT', sortOrder: 2, isActive: true }],
};

test('the filters in the sheet\'s order (31 Dec design), the older role and degree links last; four pills; 12 a batch', () => {
  expect(PANES.map((p) => p.id)).toEqual(['type', 'condition', 'expertise', 'approach', 'language', 'availability', 'mode', 'price', 'qualification']);
  expect(CHIPS.map((c) => c.label)).toEqual(['Expertise', 'Language', 'Availability', 'Price']);
  expect(BATCH).toBe(12);
});

test('buildPanes: each pane its options, under the vocabulary\'s labels', () => {
  const panes = buildPanes(cards, vocab);
  const by = Object.fromEntries(panes.map((p) => [p.id, p.options.map((o) => o.label)]));
  expect(by.condition).toEqual(['Anxiety', 'Depression']);
  expect(by.expertise).toEqual(expect.arrayContaining(['Anxiety disorders', 'Addiction', 'Child & teen']));
  expect(by.qualification).toEqual(['Psychiatrist', 'MBBS', 'MD']);
  expect(panes.find((p) => p.id === 'qualification').options.map((o) => o.group)).toEqual(['Role', 'Degree', 'Degree']);
  expect(by.approach).toEqual(['CBT', 'ACT']);
  expect(by.language).toEqual(expect.arrayContaining(['Malayalam', 'English', 'Hindi']));
  expect(by.mode).toEqual(['Online', 'In person']);
  expect(by.price.length).toBeGreaterThan(0);
  expect(by.availability.length).toBeGreaterThan(0);
});

test('knownSelection keeps known values (by value or label, any case) and drops the rest', () => {
  const panes = buildPanes(cards, vocab);
  expect(knownSelection({ condition: ['Anxiety', 'ocd'], language: ['malayalam'], expertise: ['child-teen', 'Child & teen'], qualification: ['role-psychiatrist', 'degree-phd'], tab: ['x'] }, panes))
    .toEqual({ condition: ['anxiety'], language: ['Malayalam'], expertise: ['child-teen'], qualification: ['role-psychiatrist'] });
  expect(knownSelection({ price: ['nope'] }, panes)).toEqual({});
  expect(knownSelection({}, panes)).toEqual({});
});

test('expertiseForConditions: a condition becomes the expertise that lists it, or the one it names; else nothing', () => {
  const panes = buildPanes(cards, vocab);
  expect(expertiseForConditions(['anxiety'], panes, vocab)).toEqual(['anxiety-disorders']);
  expect(expertiseForConditions(['Panic_Attacks'], panes, vocab)).toEqual(['anxiety-disorders']);
  expect(expertiseForConditions(['Addiction'], panes, vocab)).toEqual(['addiction']);
  expect(expertiseForConditions(['grief', ''], panes, vocab)).toEqual([]);
  // Without the vocabulary's mapping, only a condition that names an expertise itself.
  expect(expertiseForConditions(['anxiety', 'addiction'], panes, {})).toEqual(['addiction']);
});

test('urlSelection: ?condition= / ?concern= is the condition the sheet offers, else the matching expertise, else Any', () => {
  const panes = buildPanes(cards, vocab);
  expect(urlSelection({ selection: {}, concern: 'anxiety', conditions: ['anxiety'] }, panes, vocab)).toEqual({ condition: ['anxiety'] });
  expect(urlSelection({ selection: {}, conditions: ['panic-attacks'] }, panes, vocab)).toEqual({ expertise: ['anxiety-disorders'] });
  // Several, one of them only an expertise: anyone with any of them.
  expect(urlSelection({ selection: { expertise: ['addiction'] }, conditions: ['anxiety', 'addiction'] }, panes, vocab))
    .toEqual({ expertise: ['addiction', 'anxiety-disorders'] });
  expect(urlSelection({ selection: {}, conditions: ['grief'] }, panes, vocab)).toEqual({});
  expect(urlSelection({ selection: { language: ['English'] } }, panes, vocab)).toEqual({ language: ['English'] });
  expect(urlSelection({ selection: { qualification: ['role-psychiatrist'] } }, panes, vocab)).toEqual({ type: ['psychiatrists'] });
});

test('eventValue: the labels, "Any" when cleared, at most 60 characters, no markup', () => {
  const panes = buildPanes(cards, vocab);
  expect(eventValue({ expertise: ['anxiety-disorders', 'addiction'] }, 'expertise', panes)).toBe('Anxiety disorders, Addiction');
  expect(eventValue({ qualification: ['role-psychiatrist', 'degree-md'] }, 'qualification', panes)).toBe('Psychiatrist, MD');
  expect(eventValue({}, 'expertise', panes)).toBe('Any');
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
  expect(hasListingFilters('?condition=anxiety')).toBe(true);
  expect(hasListingFilters('?qualification=role-psychiatrist')).toBe(true);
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
  expect(run('?condition=anxiety')).toBe(true);
});
