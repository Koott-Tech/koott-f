/**
 * Back closes an open sheet first (story 3.12; EX-13, UX-20).
 *
 * While a sheet or dialog is open (every one registers with
 * `primitives/Sheet/sheetManager`, which calls `sheetHistory.open`), the page
 * holds one extra history entry with the same address. The browser's or the
 * phone's Back pops it: the sheet closes and the page and its address stay.
 *
 * A sheet closed any other way (its close button, Esc, the veil) leaves that
 * entry in place but marks it to be stepped over: the next Back lands on the
 * page's own entry and goes back once more at once, so it leaves the page as it
 * would have without the sheet. A move to another page while the entry is on
 * top replaces it instead of adding one, so no entry is left behind either way.
 *
 * Next.js's router should not see these pops, because the page under the entry is
 * the page already shown. Chrome calls the listeners of `window` in the order they
 * were added, so where the first sheet opens after the router has started, the router
 * does see them. It then shows the same page again, which does no harm as long as the
 * entry has the router's own state (lib/resetLink fills it for a link in the same tab).
 *
 * A sheet that cannot close just now (a request runs) answers its `close` with
 * STAYS_OPEN: the entry is put back, so the next Back asks it again.
 *
 * Module state is per browser tab, as `sheetManager`'s is; on the server
 * nothing happens.
 *
 *   const release = sheetHistory.open(id, close);  // a sheet opened (or replaced the open one)
 *   release();                                     // it closed (not by Back)
 *   sheetHistory.stepOff(fn);                      // the page's own Back: pop our entry, then fn()
 */

export const KEY = '__kBack';
export const STAYS_OPEN = 'stays-open';

let installed = false;
let own = null; // { id, token, mode: 'sheet' | 'skip', baseHref, topHref, topState, index, length, fromState, close }
let afterPop = null; // what to do once the pop we started has landed
let seq = 0;

const win = () => (typeof window === 'undefined' ? null : window);
const navIndex = (w) => {
  const i = w.navigation?.currentEntry?.index;
  return typeof i === 'number' && i >= 0 ? i : null;
};
const hrefOf = (w, url) => {
  try {
    return new URL(url, w.location.href).href;
  } catch (_) {
    return null;
  }
};

/** Put our entry on top of the page's, with `state` (the page's own, by default). */
function hold(w, id, close, state = w.history.state) {
  const h = w.history;
  seq += 1;
  const token = `${Date.now().toString(36)}-${seq}`;
  const baseHref = w.location.href;
  const index = navIndex(w);
  const fromState = Boolean(h.state);
  h.pushState({ ...(state || {}), [KEY]: token }, '');
  own = {
    id, token, mode: 'sheet', baseHref, topHref: w.location.href, topState: h.state,
    index: index == null ? null : index + 1, length: h.length, fromState, close,
  };
}

/**
 * Was this one step back from our entry? A new address after # (a link, or one typed) adds an
 * entry and pops too. Without the Navigation API that one is told by its empty state where the
 * page's own entry has one, and else by the longer history.
 */
function isOneBack(w, event, was) {
  const at = navIndex(w);
  if (at != null && was.index != null) return at === was.index - 1;
  return event.state != null || !(was.fromState || w.history.length > was.length);
}

function onPop(event) {
  const w = win();
  if (!w || !own) return;
  // Still on our entry; or on one that a sheet opened by this very pop has just put there. (For
  // an address typed by hand the browser lets React draw between two listeners of one event.)
  if (w.history.state?.[KEY] === own.token) return;
  const was = own;
  own = null;
  // A jump of more than one step (the history menu), or a new entry: not ours to handle.
  const oneBack = isOneBack(w, event, was);

  if (afterPop) {
    const fn = afterPop;
    afterPop = null;
    if (oneBack) event.stopImmediatePropagation();
    fn();
    return;
  }
  if (!oneBack) {
    if (was.mode === 'sheet') was.close?.();
    return;
  }
  event.stopImmediatePropagation();
  if (was.mode === 'skip') {
    // The entry under ours is this page as it was before the sheet: step over it.
    w.history.back();
    return;
  }
  // Back closed the sheet. If the address changed while it was open, the entry
  // under ours still holds the old one: bring it up to date.
  if (was.topHref && was.topHref !== w.location.href) {
    const { [KEY]: _ours, ...plain } = was.topState || {};
    w.history.replaceState(plain, '', was.topHref);
  }
  if (was.close?.() === STAYS_OPEN) hold(w, was.id, was.close, was.topState);
}

function install(w) {
  if (installed) return;
  installed = true;
  const h = w.history;
  const push = h.pushState;
  const replace = h.replaceState;

  // A move to another page while our entry is on top takes its place.
  h.pushState = function pushState(data, unused, url) {
    if (own && h.state?.[KEY] === own.token && url != null && hrefOf(w, url) !== w.location.href) {
      own = null;
      afterPop = null;
      return h.replaceState(data, unused, url);
    }
    return push.call(h, data, unused, url);
  };
  // A rewrite of our entry (the router tidying the address) keeps it ours.
  h.replaceState = function replaceState(data, unused, url) {
    if (own && h.state?.[KEY] === own.token && !(data && data[KEY])) {
      const kept = { ...(data || {}), [KEY]: own.token };
      const out = replace.call(h, kept, unused, url);
      own.topHref = w.location.href;
      own.topState = h.state;
      return out;
    }
    return replace.call(h, data, unused, url);
  };
  // Capture: before the router's own listener in browsers that keep that order on window.
  w.addEventListener('popstate', onPop, true);
}

export const sheetHistory = {
  /** A sheet opened, or replaced the open one. Returns its release. */
  open(id, close) {
    const w = win();
    if (!w) return () => {};
    install(w);
    const h = w.history;
    const onTop = own && h.state?.[KEY] === own.token;
    if (onTop && own.mode === 'sheet') {
      // One sheet replaced another (sheetManager, EX-5): same entry.
      own.id = id;
      own.close = close;
    } else if (onTop) {
      // A closed sheet's entry is still on top: use it again.
      own.mode = 'sheet';
      own.id = id;
      own.close = close;
    } else {
      hold(w, id, close);
    }
    return () => {
      if (!own || own.id !== id || own.mode !== 'sheet') return;
      // Closed by its button, Esc or the veil: the next Back steps over the entry.
      if (h.state?.[KEY] === own.token) own.mode = 'skip';
      else own = null;
    };
  },

  /** Whether one of our entries is on top of the page's own. */
  isOnTop() {
    const w = win();
    return Boolean(w && own && w.history.state?.[KEY] === own.token);
  },

  /**
   * The page's own Back while our entry is on top: pop it first, then run `fn`
   * on the page's own entry. Returns false (and runs nothing) when there is no
   * entry of ours to pop.
   */
  stepOff(fn) {
    const w = win();
    if (!w || !this.isOnTop()) return false;
    afterPop = fn;
    w.history.back();
    return true;
  },
};

/** For tests: forget everything (the listener and patches stay installed). */
export function resetSheetHistoryForTests() {
  own = null;
  afterPop = null;
}

export default sheetHistory;
