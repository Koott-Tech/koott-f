import { changedPanes, countIn, isEmptySelection, normaliseSelection, openingTab, sameSelection, toggleValue } from '../filterDraft';

// Story 3.15 (F3): the staged draft's rules.

const PANES = [{ id: 'expertise', keys: ['expertise'] }, { id: 'language', keys: ['language'] }, { id: 'availability', keys: ['availability', 'mode'] }, { id: 'price', keys: ['price'] }];

describe('filterDraft', () => {
  test('normaliseSelection drops empty panes and repeats', () => {
    expect(normaliseSelection({ a: ['x', 'x', 'y'], b: [], c: null })).toEqual({ a: ['x', 'y'] });
    expect(normaliseSelection(undefined)).toEqual({});
  });

  test('isEmptySelection and countIn', () => {
    expect(isEmptySelection({})).toBe(true);
    expect(isEmptySelection({ a: [] })).toBe(true);
    expect(isEmptySelection({ a: ['x'] })).toBe(false);
    expect(countIn({ a: ['x', 'y'] }, 'a')).toBe(2);
    expect(countIn({ a: ['x'] }, 'b')).toBe(0);
  });

  test('changedPanes ignores order and empty panes', () => {
    expect(changedPanes({ a: ['x', 'y'] }, { a: ['y', 'x'], b: [] })).toEqual([]);
    expect(changedPanes({ a: ['x'] }, { a: ['x'], b: ['z'] })).toEqual(['b']);
    expect(changedPanes({ a: ['x'], b: ['z'] }, {})).toEqual(['a', 'b']);
    expect(changedPanes({ a: ['x'] }, { a: ['y'] })).toEqual(['a']);
    expect(sameSelection({ a: ['x'] }, { a: ['x'] })).toBe(true);
  });

  test('toggleValue ticks and unticks', () => {
    const one = toggleValue({}, 'a', 'x', true);
    expect(one).toEqual({ a: ['x'] });
    expect(toggleValue(one, 'a', 'y', true)).toEqual({ a: ['x', 'y'] });
    expect(toggleValue(one, 'a', 'x', false)).toEqual({});
  });

  test('openingTab: the chip asked for, else the first applied pane, else the first', () => {
    expect(openingTab(PANES, {}, 'price')).toBe('price');
    expect(openingTab(PANES, { language: ['Hindi'], price: ['under-1000'] }, null)).toBe('language');
    expect(openingTab(PANES, { mode: ['online'] }, null)).toBe('availability');
    expect(openingTab(PANES, {}, null)).toBe('expertise');
    expect(openingTab(PANES, {}, 'nope')).toBe('expertise');
    expect(openingTab([], {}, null)).toBe(null);
  });
});
