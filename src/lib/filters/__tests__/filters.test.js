import { PRICE_BANDS, inPriceBands, priceBandOf } from '../priceBands';
import { AVAILABILITY_OPTIONS, expertiseOptions, languageOptions, matchesFilters } from '../therapistFilters';
import { readHomeFilters, setHomeFilters } from '../homeFilters';

// Story 3.15: price bands (Q6), pane matching (any within a pane, all across
// panes), the pane options, and the one reader "View all therapists" uses.

describe('price bands', () => {
  test('every local and mock price falls in exactly one band', () => {
    for (const p of [749, 999, 1000, 1200, 1299, 1300, 1499, 1500, 1699, 1999, 2000, 2299, 2699, 2999]) {
      expect(PRICE_BANDS.filter((b) => p >= b.min && p <= b.max)).toHaveLength(1);
    }
    expect(priceBandOf(999)).toBe('under-1000');
    expect(priceBandOf(1000)).toBe('1000-1499');
    expect(priceBandOf('1499.00')).toBe('1000-1499');
    expect(priceBandOf(1500)).toBe('1500-1999');
    expect(priceBandOf(2999)).toBe('2000-plus');
    expect(priceBandOf(null)).toBe(null);
    expect(priceBandOf(0)).toBe(null);
  });

  test('inPriceBands: none chosen passes; a missing price never matches a chosen band', () => {
    expect(inPriceBands(1200, [])).toBe(true);
    expect(inPriceBands(1200, ['1000-1499', '2000-plus'])).toBe(true);
    expect(inPriceBands(1600, ['1000-1499'])).toBe(false);
    expect(inPriceBands(undefined, ['1000-1499'])).toBe(false);
  });
});

const MEERA = { expertise: ['anxiety-disorders', 'depression'], languages: ['Malayalam', 'English'], price: 1500, availability: { today: true, tomorrow: true, thisWeek: true } };
const ARJUN = { expertise: [], languages: ['Malayalam', 'Hindi'], price: 1200, availability: { today: false, tomorrow: true, thisWeek: true } };
const NOBODY = { expertise: ['couples'], languages: ['English'], price: 2000, availability: null };

describe('matchesFilters', () => {
  test('no selection: everyone', () => {
    expect([MEERA, ARJUN, NOBODY].every((c) => matchesFilters(c, {}))).toBe(true);
  });

  test('within a pane any value matches', () => {
    const sel = { expertise: ['depression', 'couples'] };
    expect([MEERA, ARJUN, NOBODY].filter((c) => matchesFilters(c, sel))).toEqual([MEERA, NOBODY]);
  });

  test('an empty expertise list never matches a chosen expertise', () => {
    expect(matchesFilters(ARJUN, { expertise: ['anxiety-disorders'] })).toBe(false);
  });

  test('across panes all must match', () => {
    expect(matchesFilters(MEERA, { language: ['Malayalam'], price: ['1500-1999'] })).toBe(true);
    expect(matchesFilters(MEERA, { language: ['Malayalam'], price: ['1000-1499'] })).toBe(false);
    expect(matchesFilters(ARJUN, { language: ['hindi'], availability: ['tomorrow'] })).toBe(true);
  });

  test('availability reads the order entry; none known never matches', () => {
    expect(matchesFilters(ARJUN, { availability: ['today'] })).toBe(false);
    expect(matchesFilters(ARJUN, { availability: ['today', 'thisWeek'] })).toBe(true);
    expect(matchesFilters(NOBODY, { availability: ['thisWeek'] })).toBe(false);
  });
});

describe('pane options', () => {
  test('languages: only those a card has, Malayalam first', () => {
    expect(languageOptions([NOBODY, ARJUN, MEERA]).map((o) => o.label)).toEqual(['Malayalam', 'English', 'Hindi']);
  });

  test('expertise: active vocabulary rows in sort order, then values the vocabulary lacks', () => {
    const vocab = [
      { value: 'depression', label: 'Depression', sortOrder: 2, isActive: true },
      { value: 'anxiety-disorders', label: 'Anxiety disorders', sortOrder: 1, isActive: true },
      { value: 'old', label: 'Old', sortOrder: 0, isActive: false },
    ];
    expect(expertiseOptions(vocab, [NOBODY])).toEqual([
      { value: 'anxiety-disorders', label: 'Anxiety disorders' },
      { value: 'depression', label: 'Depression' },
      { value: 'couples', label: 'Couples' },
    ]);
    expect(expertiseOptions(null, [])).toEqual([]);
  });

  test('availability: Today, Tomorrow, This week', () => {
    expect(AVAILABILITY_OPTIONS.map((o) => o.label)).toEqual(['Today', 'Tomorrow', 'This week']);
  });
});

describe('readHomeFilters', () => {
  test('returns what Home applied last, normalised; {} after a clear', () => {
    expect(readHomeFilters()).toEqual({});
    setHomeFilters({ expertise: ['depression'], language: [] });
    expect(readHomeFilters()).toEqual({ expertise: ['depression'] });
    setHomeFilters({});
    expect(readHomeFilters()).toEqual({});
  });
});
