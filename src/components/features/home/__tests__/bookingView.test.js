import { bookingViewScrollY, isBookingView } from '../bookingView';
import { SEARCH_HINT } from '../homeContent';

// D2.3 / D2.6: the booking view's rule (H3) and the offset "Consult a therapist" scrolls to.

const BAR = 66;
const PIN = 120;

test('F3 search hint', () => {
  expect(SEARCH_HINT).toBe('Search for therapists… concerns… conditions…');
});

describe('isBookingView', () => {
  const at = (markTop, sectionBottom) => isBookingView({ markTop, sectionBottom, barHeight: BAR, pinHeight: PIN });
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
    expect(isBookingView({ markTop: NaN, sectionBottom: 1, barHeight: BAR, pinHeight: 1 })).toBe(false);
  });
});

describe('bookingViewScrollY (D2.6: no gap under the pinned chips)', () => {
  /* A model of the page at a scroll position: the band is sticky at the bar's
     height and, pinned, slid up by it; the cards follow the band's flow place. */
  function layout(scrollY, markDocY) {
    const markTop = markDocY - scrollY; // the band's flow top on screen
    const pinned = isBookingView({ markTop, sectionBottom: 5000, barHeight: BAR, pinHeight: PIN });
    const stuckTop = Math.max(markTop, BAR); // position: sticky; top: bar
    const bandTop = pinned ? stuckTop - BAR : stuckTop;
    return { pinned, bandBottom: bandTop + PIN, cardsTop: markTop + PIN };
  }

  test('lands with the search at the top of the screen', () => {
    expect(bookingViewScrollY({ markDocY: 900 })).toBe(900);
    expect(bookingViewScrollY({ markDocY: 900, pinnedTop: 0 })).toBe(900);
  });
  test('there, the band is pinned and the first card starts right under it', () => {
    const y = bookingViewScrollY({ markDocY: 900 });
    const { pinned, bandBottom, cardsTop } = layout(y, 900);
    expect(pinned).toBe(true);
    expect(cardsTop - bandBottom).toBe(0);
  });
  test('the D2.3 target (one bar short) left a bar-high gap', () => {
    const old = 900 - BAR + 1;
    const { bandBottom, cardsTop } = layout(old, 900);
    expect(cardsTop - bandBottom).toBe(BAR - 1);
  });
  test('rounds fractional marks to whole px and never goes above the top', () => {
    expect(bookingViewScrollY({ markDocY: 900.4 })).toBe(900);
    expect(bookingViewScrollY({ markDocY: 10, pinnedTop: 66 })).toBe(0);
    expect(bookingViewScrollY({ markDocY: NaN })).toBe(0);
    expect(bookingViewScrollY({ markDocY: 500, pinnedTop: NaN })).toBe(500);
  });
});
