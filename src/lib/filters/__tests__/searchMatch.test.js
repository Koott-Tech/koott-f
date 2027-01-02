import { labelsOf, matchesSearch } from '../searchMatch';

// Story 4.1, requirement 7: one search for Home and the listing (names and concerns).
const card = { name: 'Meera Nair', role: 'Clinical Psychologist', rawTags: ['anxiety', 'stress-burnout'], expertise: ['sleep-disorders', 'ocd'] };

describe('matchesSearch', () => {
  test('an empty search matches everyone', () => {
    expect(matchesSearch(card, '')).toBe(true);
    expect(matchesSearch(card, '   ')).toBe(true);
  });

  test('name and role, any case', () => {
    expect(matchesSearch(card, 'MEERA')).toBe(true);
    expect(matchesSearch(card, 'clinical')).toBe(true);
    expect(matchesSearch(card, 'arjun')).toBe(false);
  });

  test('what they help with, hyphens read as spaces', () => {
    expect(matchesSearch(card, 'anxiety')).toBe(true);
    expect(matchesSearch(card, 'stress burn')).toBe(true);
  });

  test('a sub-concern under an Expertise', () => {
    const labels = labelsOf([{ value: 'ocd', label: 'OCD', keywords: ['Checking again and again'] }]);
    expect(matchesSearch(card, 'checking again', labels)).toBe(true);
    expect(matchesSearch({ ...card, expertise: [] }, 'checking again', labels)).toBe(false);
  });

  test('Expertise by its vocabulary label, else by its value', () => {
    const labels = labelsOf([{ value: 'sleep-disorders', label: 'Sleep disorders' }, { value: 'ocd', label: 'OCD' }]);
    expect(labels.get('ocd')).toBe('ocd');
    expect(matchesSearch(card, 'sleep dis', labels)).toBe(true);
    expect(matchesSearch(card, 'sleep dis')).toBe(true);
    expect(matchesSearch({ name: 'X', expertise: ['grief-and-loss'] }, 'grief & loss', labelsOf([{ value: 'grief-and-loss', label: 'Grief & loss' }]))).toBe(true);
  });

  test('a card with missing fields does not throw', () => {
    expect(matchesSearch({}, 'x')).toBe(false);
  });
});
