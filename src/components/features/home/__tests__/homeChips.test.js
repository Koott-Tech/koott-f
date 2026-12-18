import { HOME_CHIPS, SHEET_PANES, SEARCH_HINT, paneForChip } from '../homeChips';
import { bookingViewScrollY, isBookingView } from '../bookingView';

// D2.3: the chip → pane mapping (F3, F1, F2) and the booking view's rule (H3).

describe('homeChips', () => {
  test('chips in F3 order after Filters', () => {
    expect(HOME_CHIPS.map((c) => c.label)).toEqual(['Concerns', 'Expertise', 'Language', 'Availability']);
    expect(SEARCH_HINT).toBe('Search for therapists… concerns… conditions…');
  });
  test('D5.1: Concerns opens Concerns (pane id expertise); Expertise its Role / Degree pane; Language and Availability their own', () => {
    expect(SHEET_PANES.map((p) => p.label)).toEqual(['Concerns', 'Expertise', 'Languages', 'Availability', 'Price']);
    expect(paneForChip('concerns')).toBe('expertise');
    expect(paneForChip('expertise')).toBe('qualification');
    expect(paneForChip('language')).toBe('language');
    expect(paneForChip('availability')).toBe('availability');
  });
  test('every chip opens a pane the sheet has', () => {
    const ids = SHEET_PANES.map((p) => p.id);
    HOME_CHIPS.forEach((c) => expect(ids).toContain(paneForChip(c.id)));
  });
  test('an unknown chip opens the whole sheet', () => {
    expect(paneForChip('price')).toBeNull();
    expect(paneForChip(null)).toBeNull();
  });
});

describe('bookingView', () => {
  const at = (markTop, sectionBottom) => isBookingView({ markTop, sectionBottom, barHeight: 66, pinHeight: 120 });
  test('off while the search rests below the bar', () => {
    expect(at(400, 3000)).toBe(false);
    expect(at(67, 3000)).toBe(false);
  });
  test('on once the search reaches the bar, while the list fills the screen', () => {
    expect(at(66, 3000)).toBe(true);
    expect(at(-2000, 900)).toBe(true);
  });
  test('off again once the list has scrolled away under the band', () => {
    expect(at(-3000, 186)).toBe(false);
    expect(at(-3000, 187)).toBe(true);
  });
  test('missing measures: off', () => {
    expect(isBookingView({ markTop: NaN, sectionBottom: 1, barHeight: 66, pinHeight: 1 })).toBe(false);
  });
  test('the scroll target puts the search one px past the line', () => {
    expect(bookingViewScrollY({ markDocY: 900, barHeight: 66 })).toBe(835);
    expect(isBookingView({ markTop: 900 - 835, sectionBottom: 3000, barHeight: 66, pinHeight: 120 })).toBe(true);
    expect(bookingViewScrollY({ markDocY: 10, barHeight: 66 })).toBe(0);
  });
});
