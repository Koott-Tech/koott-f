/** @jest-environment jsdom */
import {
  HERO_ENTER_ATTR, HERO_THEME_ATTR, HERO_THEME_SCRIPT, heroOverride, heroTheme, isChristmasSeason, kolkataMonthDay,
} from '@/lib/heroSeason';

// D11.2: the Christmas hero from 1 Dec to 6 Jan in Asia/Kolkata, ?hero= forces either.
const at = (iso) => new Date(iso);

describe('isChristmasSeason (Asia/Kolkata)', () => {
  test.each([
    ['2026-11-30T18:29:00Z', false], // 23:59 on 30 Nov in Kolkata
    ['2026-11-30T18:30:00Z', true], //  00:00 on 1 Dec in Kolkata (still 30 Nov in UTC)
    ['2026-12-19T06:30:00Z', true],
    ['2026-12-31T23:00:00Z', true], //  1 Jan in Kolkata
    ['2027-01-06T18:29:00Z', true], //  23:59 on 6 Jan
    ['2027-01-06T18:30:00Z', false], // 00:00 on 7 Jan
    ['2027-06-15T06:30:00Z', false],
  ])('%s → %s', (iso, want) => {
    expect(isChristmasSeason(at(iso))).toBe(want);
  });
  test('kolkataMonthDay reads the Kolkata calendar, not UTC', () => {
    expect(kolkataMonthDay(at('2026-11-30T19:00:00Z'))).toEqual({ month: 12, day: 1 });
  });
});

describe('heroOverride / heroTheme', () => {
  test('?hero=christmas and ?hero=sky force a version; anything else is ignored', () => {
    expect(heroOverride('?hero=christmas')).toBe('christmas');
    expect(heroOverride('?a=1&hero=sky')).toBe('sky');
    expect(heroOverride('?hero=summer')).toBeNull();
    expect(heroOverride('')).toBeNull();
  });
  test('the query wins over the date', () => {
    const summer = at('2027-06-15T06:30:00Z');
    const dec = at('2026-12-19T06:30:00Z');
    expect(heroTheme({ date: summer })).toBe('sky');
    expect(heroTheme({ date: dec })).toBe('christmas');
    expect(heroTheme({ date: summer, search: '?hero=christmas' })).toBe('christmas');
    expect(heroTheme({ date: dec, search: '?hero=sky' })).toBe('sky');
  });
});

describe('HERO_THEME_SCRIPT (inline, before the hero paints)', () => {
  const d = document.documentElement;
  const run = (search = '') => {
    window.history.replaceState(null, '', `/${search}`);
    // The inline script, exactly as the page runs it.
    new Function(HERO_THEME_SCRIPT)();
  };
  beforeEach(() => {
    d.removeAttribute(HERO_THEME_ATTR);
    d.removeAttribute(HERO_ENTER_ATTR);
    document.body.className = '';
    delete window.__koottSplashHold;
    window.matchMedia = () => ({ matches: false });
    jest.useFakeTimers();
  });
  afterEach(() => { jest.useRealTimers(); });

  test('agrees with heroTheme on the date and the query', () => {
    document.body.classList.add('loaded'); // no entrance waiting here
    jest.setSystemTime(at('2026-11-30T18:30:00Z'));
    run();
    expect(d.getAttribute(HERO_THEME_ATTR)).toBe('christmas');
    jest.setSystemTime(at('2027-01-06T18:30:00Z'));
    run();
    expect(d.getAttribute(HERO_THEME_ATTR)).toBe('sky');
    run('?hero=christmas');
    expect(d.getAttribute(HERO_THEME_ATTR)).toBe('christmas');
    jest.setSystemTime(at('2026-12-19T06:30:00Z'));
    run('?x=1&hero=sky');
    expect(d.getAttribute(HERO_THEME_ATTR)).toBe('sky');
  });

  test('the entrance waits for the loader to lift, then plays (a lead into the preloader\'s lift)', async () => {
    window.__koottSplashHold = true;
    run();
    expect(d.getAttribute(HERO_ENTER_ATTR)).toBe('wait');
    document.body.classList.add('loaded');
    await Promise.resolve(); // the MutationObserver's callback
    expect(d.getAttribute(HERO_ENTER_ATTR)).toBe('wait');
    jest.advanceTimersByTime(400);
    expect(d.getAttribute(HERO_ENTER_ATTR)).toBe('play');
  });

  test('no preloader and the page already shown: plays at once; never stuck past the cap', () => {
    document.body.classList.add('loaded');
    run();
    expect(d.getAttribute(HERO_ENTER_ATTR)).toBe('play');
    document.body.className = '';
    d.removeAttribute(HERO_ENTER_ATTR);
    run();
    expect(d.getAttribute(HERO_ENTER_ATTR)).toBe('wait');
    jest.advanceTimersByTime(9000);
    expect(d.getAttribute(HERO_ENTER_ATTR)).toBe('play');
  });

  test('reduced motion: no entrance at all', () => {
    window.matchMedia = () => ({ matches: true });
    run();
    expect(d.getAttribute(HERO_THEME_ATTR)).toBeTruthy();
    expect(d.hasAttribute(HERO_ENTER_ATTR)).toBe(false);
  });
});
