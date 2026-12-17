import { CONCERN_PARAM, LISTING_PARAMS, LISTING_PATH, listingHref, listingSearch, parseListingSearch } from '../listingUrl';

// Story 3.10, Q4: the ad landing's chips open the listing with the chosen filters in its URL.
// Story 4.1, requirement 5: every applied filter lives in the URL; anything unknown is Any.
describe('listingHref', () => {
  test('no selection is the bare listing', () => {
    expect(listingHref({})).toBe(LISTING_PATH);
    expect(listingHref(undefined)).toBe(LISTING_PATH);
    expect(listingHref({ expertise: [] })).toBe(LISTING_PATH);
    expect(listingHref({}, '   ')).toBe(LISTING_PATH);
  });

  test('one repeated parameter per pane, in the panes’ order, duplicates dropped', () => {
    expect(listingHref({ price: ['under-1000'], expertise: ['anxiety', 'ocd', 'anxiety'], language: ['Malayalam'] }))
      .toBe('/book-malayali-psychologists?expertise=anxiety&expertise=ocd&language=Malayalam&price=under-1000');
  });

  test('every listing pane is written, in the rail order, then the search; unknown panes are left out', () => {
    expect(LISTING_PARAMS).toEqual(['condition', 'expertise', 'approach', 'language', 'availability', 'price', 'mode']);
    expect(listingHref({ mode: ['online'], availability: ['thisWeek'], language: ['Tamil & Hindi'], tab: ['child'], condition: ['anxiety'], approach: ['cbt'] }, ' sleep '))
      .toBe('/book-malayali-psychologists?condition=anxiety&approach=cbt&language=Tamil+%26+Hindi&availability=thisWeek&mode=online&q=sleep');
    expect(listingSearch({ expertise: ['child-teen'] })).toBe('?expertise=child-teen');
  });
});

describe('parseListingSearch', () => {
  test('no query string: every filter is Any', () => {
    expect(parseListingSearch('')).toEqual({ selection: {}, query: '', concern: '' });
    expect(parseListingSearch(null)).toEqual({ selection: {}, query: '', concern: '' });
  });

  test('reads what listingHref writes (round trip)', () => {
    const sel = { condition: ['anxiety'], expertise: ['child-teen', 'ocd'], language: ['Malayalam'], price: ['2000-plus'], mode: ['in_person'] };
    const href = listingHref(sel, 'meera');
    expect(parseListingSearch(href.split('?')[1])).toEqual({ selection: sel, query: 'meera', concern: '' });
    expect(parseListingSearch(new URLSearchParams(href.split('?')[1])).selection).toEqual(sel);
  });

  test('old ?tab= and ?preset=, unknown parameters and empty values are ignored', () => {
    expect(parseListingSearch('?tab=child&preset=child-teen&foo=1&language=&price=%20')).toEqual({ selection: {}, query: '', concern: '' });
  });

  test('values outside `known` are dropped; known values kept', () => {
    const known = { price: ['under-1000'], expertise: new Set(['ocd']) };
    expect(parseListingSearch('price=cheap&price=under-1000&expertise=nope', known).selection).toEqual({ price: ['under-1000'] });
  });

  test('?concern= becomes a Conditions value (and stays in `concern`)', () => {
    expect(CONCERN_PARAM).toBe('concern');
    expect(parseListingSearch('concern=anxiety')).toEqual({ selection: { condition: ['anxiety'] }, query: '', concern: 'anxiety' });
    expect(parseListingSearch('condition=anxiety&concern=anxiety').selection).toEqual({ condition: ['anxiety'] });
  });

  test('accepts a plain object (Next searchParams) and caps a long search', () => {
    expect(parseListingSearch({ language: ['Malayalam', 'English'], q: 'x'.repeat(200) }).selection).toEqual({ language: ['Malayalam', 'English'] });
    expect(parseListingSearch({ q: 'x'.repeat(200) }).query).toHaveLength(80);
  });
});

describe('concernHref (/lp Book links)', () => {
  const { concernHref } = require('../listingUrl');
  test('the slug without its "-treatment" / "-therapy" / "-counselling" ending', () => {
    expect(concernHref('anxiety-treatment')).toBe('/book-malayali-psychologists?concern=anxiety');
    expect(concernHref('depression-therapy')).toBe('/book-malayali-psychologists?concern=depression');
    expect(concernHref('relationship-counselling')).toBe('/book-malayali-psychologists?concern=relationship');
    expect(concernHref('counselling-for-trauma')).toBe('/book-malayali-psychologists?concern=trauma');
    expect(concernHref('burnout-recovery')).toBe('/book-malayali-psychologists?concern=burnout');
    expect(concernHref('ocd')).toBe('/book-malayali-psychologists?concern=ocd');
    expect(concernHref('')).toBe('/book-malayali-psychologists');
  });
});
