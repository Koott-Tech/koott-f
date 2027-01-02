import {
  TUCK_LATENCY_MS, TUCK_SLACK, bookingViewScrollY, isBookingView, tuckDuration, tuckLead,
} from '../bookingView';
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

// D9.2: the band is plain sticky at the top (it pins only when it reaches it, and
// never moves on its own), only the bar's transform changes, and the h1 pill
// stays on one line by setting its size from the card's width (D9: the full
// content width, the user's call; it was the copy block's).
describe('D9.2 styles', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const home = read('Home.module.css');
  const rule = (css, sel) => (css.match(new RegExp(`\\n${sel.replace(/[.[\]]/g, '\\$&')}\\{([^}]*)\\}`)) || [])[1] || '';

  test('the filter row stays at the top: the band pins its own search row (12 + 56) above the screen (B3)', () => {
    expect(rule(home, '.finder')).toMatch(/position:sticky;top:-68px;/);
    expect(rule(home, '.finderSearch')).toMatch(/padding:12px 16px 0;/);
    expect(rule(home, '.search')).toMatch(/height:56px;/);
    expect(rule(home, '.finder')).not.toMatch(/transform|transition/);
    expect(rule(home, '.finder[data-pinned]')).not.toMatch(/transform|top:/);
  });
  test('the bar tucks with a transform only', () => {
    expect(rule(home, '.siteBar[data-tucked]')).toBe('transform:translate3d(0,-100%,0);');
  });
  test('the h1 strip: one line along the card\'s foot, 14 at most, smaller on a narrow screen (31 Dec)', () => {
    const h1 = rule(read('HomeHero.module.css'), '.h1');
    expect(h1).toMatch(/left:0;right:0;bottom:0;/);
    expect(h1).toMatch(/white-space:nowrap/);
    expect(h1).toMatch(/font-size:min\(14px,calc\(\(100vw - 32px\) \/ 21\.5\)\)/);
  });
  test('the page starts under the fixed bar: its top padding is the bar\'s height (D9)', () => {
    expect(rule(home, '.page')).toMatch(/--home-bar:var\(--spacing-k-header-height\);padding-top:var\(--home-bar\);/);
    expect(home).not.toMatch(/\.topbar/); // the bar's look is TopBar's alone
  });
});

describe('the bar tucks a little ahead (D9.3: the chips never pass under it)', () => {
  test('the lead: a few px at rest, more the faster the page goes down', () => {
    expect(tuckLead(0)).toBe(TUCK_SLACK);
    expect(tuckLead(-3)).toBe(TUCK_SLACK);
    expect(tuckLead(0.2)).toBe(TUCK_SLACK + 10);
    expect(tuckLead(3)).toBe(TUCK_SLACK + 150);
  });
  test('isBookingView turns on that far below the bar, never past the section', () => {
    const base = { sectionBottom: 3000, barHeight: BAR, pinHeight: PIN };
    expect(isBookingView({ ...base, markTop: BAR + 20, lead: 20 })).toBe(true);
    expect(isBookingView({ ...base, markTop: BAR + 21, lead: 20 })).toBe(false);
    expect(isBookingView({ ...base, markTop: BAR + 21 })).toBe(false);
    expect(isBookingView({ ...base, sectionBottom: BAR + PIN, markTop: 0, lead: 50 })).toBe(false);
  });
  test('the slide is the drawer’s 400 ms at rest, shorter when fast, so the bar is gone before the search reaches the top', () => {
    expect(tuckDuration({ markTop: 74, barHeight: BAR, speed: 0 })).toBe(400);
    for (const speed of [0.2, 0.5, 1, 2, 4, 6]) {
      const markTop = BAR + tuckLead(speed);
      const d = tuckDuration({ markTop, barHeight: BAR, speed });
      expect(d).toBeLessThanOrEqual(400);
      // Where the search is when the bar is gone: still at or below the top.
      expect(markTop - speed * (TUCK_LATENCY_MS + d)).toBeGreaterThanOrEqual(-0.5);
    }
  });
});
