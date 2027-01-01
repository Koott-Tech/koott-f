/** @jest-environment jsdom */

// Story 3.12, requirement 3: Back closes an open sheet first, and a sheet closed
// another way leaves no extra Back step behind.

// jsdom traverses on a timer, later under a loaded full run, so a fixed wait flaked.
// Count every pop: this capture listener is added before sheetHistory loads and adds its
// own, so it hears even a pop sheetHistory stops.
let pops = 0;
let atPop = null; // what somebody who hears the pop before sheetHistory does
window.addEventListener('popstate', () => { pops += 1; atPop?.(); }, true);
const { KEY, STAYS_OPEN, resetSheetHistoryForTests, sheetHistory } = require('../sheetHistory');
const tick = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
// Wait for the pop, then until no further pop follows (a listener may go back again).
const popped = async (since) => {
  const until = Date.now() + 5000;
  while (pops === since && Date.now() < until) await tick(5);
  let seen;
  do { seen = pops; await tick(30); } while (pops !== seen);
};
const back = async () => { const since = pops; window.history.back(); await popped(since); };

let pageListener;
beforeEach(() => {
  resetSheetHistoryForTests();
  window.history.replaceState({ page: 'base' }, '', '/service-page/meera');
  pageListener = jest.fn();
  window.addEventListener('popstate', pageListener);
});
afterEach(() => window.removeEventListener('popstate', pageListener));

describe('sheetHistory', () => {
  test('opening holds one entry with the same address; Back closes the sheet and stays', async () => {
    const close = jest.fn();
    const release = sheetHistory.open('a', close);
    expect(window.history.state[KEY]).toBeTruthy();
    expect(window.location.pathname).toBe('/service-page/meera');

    await back();
    expect(close).toHaveBeenCalledTimes(1);
    expect(window.location.pathname).toBe('/service-page/meera');
    expect(window.history.state).toEqual({ page: 'base' });
    // The router's own listener never hears this pop.
    expect(pageListener).not.toHaveBeenCalled();
    release(); // the sheet's own cleanup after closing: nothing more
    expect(sheetHistory.isOnTop()).toBe(false);
  });

  test('closed by its button: the next Back steps over the entry', async () => {
    const close = jest.fn();
    const release = sheetHistory.open('a', close);
    release();
    expect(sheetHistory.isOnTop()).toBe(true);
    // Back lands on the page's own entry, which goes back once more at once.
    const spy = jest.spyOn(window.history, 'back');
    await back();
    expect(close).not.toHaveBeenCalled();
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });

  test('a second sheet over a closed one reuses its entry', async () => {
    sheetHistory.open('a', jest.fn())();
    const b = jest.fn();
    sheetHistory.open('b', b);
    await back();
    expect(b).toHaveBeenCalledTimes(1);
    expect(window.history.state).toEqual({ page: 'base' }); // one Back: on the page's own entry
  });

  test('one sheet replacing another keeps the one entry, and Back closes the new one', async () => {
    const a = jest.fn();
    const b = jest.fn();
    const releaseA = sheetHistory.open('a', a);
    sheetHistory.open('b', b);
    releaseA(); // a closing because b replaced it
    await back();
    expect(window.history.state).toEqual({ page: 'base' });
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledTimes(1);
  });

  test('a move to another page while the entry is on top replaces it', async () => {
    sheetHistory.open('a', jest.fn());
    window.history.pushState({ next: 1 }, '', '/book/meera');
    expect(window.location.pathname).toBe('/book/meera');
    expect(sheetHistory.isOnTop()).toBe(false);
    await back();
    // Back from the new page lands on the page itself, not on the sheet's entry.
    expect(window.location.pathname).toBe('/service-page/meera');
    expect(window.history.state).toEqual({ page: 'base' });
  });

  test('a rewrite of the address while open keeps the entry ours', async () => {
    const close = jest.fn();
    sheetHistory.open('a', close);
    window.history.replaceState({ tidy: 1 }, '', '/service-page/meera?x=1');
    expect(sheetHistory.isOnTop()).toBe(true);
    await back();
    expect(close).toHaveBeenCalledTimes(1);
    // The page keeps the newer address.
    expect(window.location.search).toBe('?x=1');
  });

  test('a sheet that cannot close yet stays, and the next Back asks it again', async () => {
    const close = jest.fn(() => STAYS_OPEN);
    const release = sheetHistory.open('a', close);
    window.history.replaceState({ page: 'base', mark: 1 }, '');
    for (const times of [1, 2]) {
      await back();
      expect(close).toHaveBeenCalledTimes(times);
      expect(sheetHistory.isOnTop()).toBe(true);
    }
    expect(window.history.state).toMatchObject({ page: 'base', mark: 1 }); // the entry as it was
    close.mockReturnValue(undefined);
    await back();
    expect(close).toHaveBeenCalledTimes(3);
    expect(window.history.state).toEqual({ page: 'base' });
    release();
  });

  test.each(['closed', 'open'])('a sheet opened by the pop itself, before we hear it, stays open (another was %s)', async (before) => {
    const old = jest.fn();
    const release = sheetHistory.open('a', old);
    if (before === 'closed') release();
    const close = jest.fn();
    atPop = () => { atPop = null; sheetHistory.open('b', close); release(); };
    const since = pops;
    window.location.hash = '#second';
    await popped(since);
    expect(close).not.toHaveBeenCalled();
    expect(sheetHistory.isOnTop()).toBe(true);
    await back(); // and its own Back closes it
    expect(close).toHaveBeenCalledTimes(1);
    expect(window.location.hash).toBe('#second');
  });

  // jsdom has no Navigation API, as older browsers: the case this has to tell by itself.
  test.each([['with', { page: 'base' }], ['without', null]])('a new address after # is not a Back (a page %s a state of its own)', async (_, state) => {
    window.history.replaceState(state, '', '/login');
    sheetHistory.open('a', jest.fn())(); // closed by its button: its entry is on top, to be stepped over
    const spy = jest.spyOn(window.history, 'back');
    let since = pops;
    window.location.hash = '#second';
    await popped(since);
    expect(spy).not.toHaveBeenCalled();
    expect(window.location.hash).toBe('#second');
    expect(pageListener).toHaveBeenCalledTimes(1);

    const close = jest.fn();
    sheetHistory.open('b', close);
    since = pops;
    window.location.hash = '#third';
    await popped(since);
    expect(close).toHaveBeenCalledTimes(1); // a new address closes an open sheet, and stays
    expect(window.location.hash).toBe('#third');
    spy.mockRestore();
  });

  test("stepOff: the page's own Back pops the entry first, then decides", async () => {
    expect(sheetHistory.stepOff(jest.fn())).toBe(false);
    const close = jest.fn();
    sheetHistory.open('a', close);
    const then = jest.fn();
    const since = pops;
    expect(sheetHistory.stepOff(then)).toBe(true);
    await popped(since);
    expect(then).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
    expect(window.history.state).toEqual({ page: 'base' });
  });
});

// 1 Jan 2027: a page that takes this one's place takes the place of both entries.
describe('another page in the place of this one', () => {
  const at = () => window.location.pathname + window.location.search;
  const settled = async (since) => popped(since);

  test('after the sheet closed: Back goes to the page before, not to the old address', async () => {
    window.history.replaceState({ page: 'profile' }, '', '/service-page/meera');
    window.history.pushState({ page: 'book' }, '', '/book/meera');
    sheetHistory.open('a', jest.fn())();
    const since = pops;
    window.history.replaceState({ page: 'session' }, '', '/profile/sessions/1');
    await settled(since);
    expect(at()).toBe('/profile/sessions/1');
    expect(window.history.state).toEqual({ page: 'session' });
    expect(sheetHistory.isOnTop()).toBe(false);
    expect(pageListener).not.toHaveBeenCalled();
    window.history.pushState({ page: 'help' }, '', '/profile/help');
    await back();
    expect(at()).toBe('/profile/sessions/1');
    await back();
    expect(at()).toBe('/service-page/meera');
  });

  test('the address changed while the sheet was open: folded when it closes', async () => {
    window.history.pushState({ page: 'list' }, '', '/list');
    const release = sheetHistory.open('a', jest.fn());
    window.history.replaceState({ page: 'list' }, '', '/list?q=meera');
    const since = pops;
    release();
    await settled(since);
    expect(at()).toBe('/list?q=meera');
    window.history.pushState({ page: 'profile' }, '', '/service-page/meera');
    await back();
    expect(at()).toBe('/list?q=meera');
  });

  test('a move on, a new sheet or a Back while it folds waits for it', async () => {
    window.history.pushState({ page: 'list' }, '', '/list');
    sheetHistory.open('a', jest.fn())();
    let since = pops;
    window.history.replaceState({ page: 'list' }, '', '/list?q=1');
    window.history.pushState({ page: 'profile' }, '', '/service-page/x');
    await settled(since);
    expect(at()).toBe('/service-page/x');
    await back();
    expect(at()).toBe('/list?q=1');

    sheetHistory.open('b', jest.fn())();
    since = pops;
    window.history.replaceState({ page: 'list' }, '', '/list?q=2');
    const close = jest.fn();
    sheetHistory.open('c', close);
    await settled(since);
    expect(at()).toBe('/list?q=2');
    expect(sheetHistory.isOnTop()).toBe(true);
    await back();
    expect(close).toHaveBeenCalledTimes(1);

    sheetHistory.open('d', jest.fn())();
    since = pops;
    window.history.replaceState({ page: 'list' }, '', '/list?q=3');
    const fn = jest.fn();
    expect(sheetHistory.stepOff(fn)).toBe(true);
    await settled(since);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(at()).toBe('/list?q=3');
  });
});
