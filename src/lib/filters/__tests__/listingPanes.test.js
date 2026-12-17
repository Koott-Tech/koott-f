import { CHILD_TEEN } from '../childTeen';
import { MODE_OPTIONS, approachOptions, conditionOptions, matchesFilters, modeOptions, vocabOptions } from '../therapistFilters';

// Story 4.1, requirements 4, 6 and 8: the panes the listing adds (Conditions,
// Approaches, Mode) and "Child & teen" under Expertise.
const row = (value, label, sortOrder, isActive = true) => ({ value, label, sortOrder, isActive });
const MEERA = { rawTags: ['anxiety', 'sleep'], expertise: ['anxiety-disorders'], methods: ['cbt'], modes: ['online', 'in_person'], languages: ['Malayalam'], price: 1500, childTeen: false };
const ANJALI = { rawTags: ['child-adolescent', 'parenting'], expertise: [], methods: [], modes: ['online'], languages: ['English'], price: 1300, childTeen: true };

describe('pane options', () => {
  test('vocabulary rows in sort order, inactive ones dropped, then the cards’ own values', () => {
    const vocab = [row('depression', 'Depression', 20), row('anxiety', 'Anxiety', 10), row('old', 'Old', 5, false)];
    expect(conditionOptions(vocab, [MEERA, ANJALI]).map((o) => o.label))
      .toEqual(['Anxiety', 'Depression', 'Sleep', 'Child adolescent', 'Parenting']);
    expect(approachOptions([row('cbt', 'CBT', 10), row('act', 'ACT', 20)], [MEERA, { methods: ['emdr'] }]).map((o) => o.value))
      .toEqual(['cbt', 'act', 'emdr']);
    expect(vocabOptions(null, null, () => [])).toEqual([]);
  });

  test('Mode lists what the cards offer, in order; both when none say', () => {
    expect(MODE_OPTIONS.map((m) => m.label)).toEqual(['Online', 'In person']);
    expect(modeOptions([ANJALI]).map((m) => m.value)).toEqual(['online']);
    expect(modeOptions([ANJALI, MEERA]).map((m) => m.value)).toEqual(['online', 'in_person']);
    expect(modeOptions([])).toEqual(MODE_OPTIONS);
  });
});

describe('matchesFilters on the listing panes', () => {
  test('Conditions match area_of_expertise, any case; a free concern too', () => {
    expect(matchesFilters(MEERA, { condition: ['Anxiety'] })).toBe(true);
    expect(matchesFilters(ANJALI, { condition: ['anxiety'] })).toBe(false);
    expect(matchesFilters(ANJALI, { condition: ['anxiety', 'parenting'] })).toBe(true);
  });

  test('Approaches and Mode', () => {
    expect(matchesFilters(MEERA, { approach: ['cbt'] })).toBe(true);
    expect(matchesFilters(ANJALI, { approach: ['cbt'] })).toBe(false);
    expect(matchesFilters(MEERA, { mode: ['in_person'] })).toBe(true);
    expect(matchesFilters(ANJALI, { mode: ['in_person'] })).toBe(false);
  });

  test('"Child & teen" under Expertise matches child work, alone or with other values', () => {
    expect(matchesFilters(ANJALI, { expertise: [CHILD_TEEN] })).toBe(true);
    expect(matchesFilters(MEERA, { expertise: [CHILD_TEEN] })).toBe(false);
    expect(matchesFilters(MEERA, { expertise: [CHILD_TEEN, 'anxiety-disorders'] })).toBe(true);
  });

  test('panes combine: all must match', () => {
    expect(matchesFilters(MEERA, { condition: ['anxiety'], mode: ['in_person'], price: ['1500-1999'] })).toBe(true);
    expect(matchesFilters(MEERA, { condition: ['anxiety'], language: ['English'] })).toBe(false);
  });
});
