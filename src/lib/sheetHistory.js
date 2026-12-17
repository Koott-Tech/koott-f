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
 * Next.js's router never sees these pops (they stop before its popstate
 * listener), because the page under the entry is the page already shown.
 *
 * Module state is per browser tab, as `sheetManager`'s is; on the server
 * nothing happens.
 *
 *   const release = sheetHistory.open(id, close);  // a sheet opened (or replaced the open one)
 *   release();                                     // it closed (not by Back)
 *   sheetHistory.stepOff(fn);                      // the page's own Back: pop our entry, then fn()
 */

export const KEY = '__kBack';

let installed = false;
let own = null; // { id, token, mode: 'sheet' | 'skip', baseHref, topHref, topState, index, close }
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

function onPop(event) {
  const w = win();
  if (!w || !own) return;
  if (event.state?.[KEY] === own.token) return; // still on our entry
  const was = own;
  own = null;
  const at = navIndex(w);
  // A jump of more than one step (the history menu): not ours to handle.
  const oneBack = at == null || was.index == null || at === was.index - 1;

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
  was.close?.();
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
  // Capture, so it runs before the router's own popstate listener on window.
  w.addEventListener('popstate', onPop, true);
}

export const sheetHistory = {
  /** A sheet opened, or replaced the open one. Returns its release. */
  open(id, close) {
    const w = win();
    if (!w) return () => {};
    install(w);
    const h = w.history;
    if (own?.mode === 'sheet') {
      // One sheet replaced another (sheetManager, EX-5): same entry.
      own.id = id;
      own.close = close;
    } else if (own?.mode === 'skip' && h.state?.[KEY] === own.token) {
      // A closed sheet's entry is still on top: use it again.
      own.mode = 'sheet';
      own.id = id;
      own.close = close;
    } else {
      seq += 1;
      const token = `${Date.now().toString(36)}-${seq}`;
      const baseHref = w.location.href;
      const index = navIndex(w);
      h.pushState({ ...(h.state || {}), [KEY]: token }, '');
      own = {
        id, token, mode: 'sheet', baseHref, topHref: w.location.href, topState: h.state,
        index: index == null ? null : index + 1, close,
      };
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
