import { LISTING_PATH, listingHref } from '../listingUrl';

// Story 3.10, Q4: the ad landing's chips open the listing with the chosen filters in its URL.
describe('listingHref', () => {
  test('no selection is the bare listing', () => {
    expect(listingHref({})).toBe(LISTING_PATH);
    expect(listingHref(undefined)).toBe(LISTING_PATH);
    expect(listingHref({ expertise: [] })).toBe(LISTING_PATH);
  });

  test('one repeated parameter per pane, in the panes’ order, duplicates dropped', () => {
    expect(listingHref({ price: ['under-1000'], expertise: ['anxiety', 'ocd', 'anxiety'], language: ['Malayalam'] }))
      .toBe('/book-malayali-psychologists?expertise=anxiety&expertise=ocd&language=Malayalam&price=under-1000');
  });

  test('values are encoded and unknown panes are left out', () => {
    expect(listingHref({ availability: ['thisWeek'], language: ['Tamil & Hindi'], mode: ['online'] }))
      .toBe('/book-malayali-psychologists?language=Tamil+%26+Hindi&availability=thisWeek');
  });
});
