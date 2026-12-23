/**
 * The link of the "choose a new password" email: /login#reset=<token> (story 5.10).
 *
 * Whoever holds the token can set the account's password, so it goes to one place
 * only, the POST that uses it. `resetLinkScript()` runs first in <head> (app/layout.js):
 * it takes the token out of the address (path and query stay) before anything else on
 * the page can read it, and keeps it in a closure. `takeResetToken()` hands it over
 * once, and nothing of it is left on `window`. Never put it in storage, a cookie, an
 * address, a log or an event.
 *
 * A second link opened in the same tab changes only the fragment and loads nothing, so
 * the script also listens for that (`popstate` comes before `hashchange`, and before
 * the listeners of the app and of PostHog, which are added later). It then says
 * RESET_LINK_EVENT, without the token, and /login asks for it.
 *
 * `navigation.activation.entry` would keep the full address for the life of the page, clean
 * address or not. So after a page load with a link the script answers `activation` itself:
 * the same `from` and type, and as `entry` the clean one, which has the same `key` (all that
 * Next.js reads of it). KNOWN LIMIT: the browser's own object cannot be emptied. A script that
 * makes a same-origin frame and borrows its untouched `activation` getter could still read the
 * address, as could a browser extension; nothing on Koott does.
 *
 * A reload loses the token, on purpose. `markLink()` leaves a mark without any secret in the
 * history entry while the link's form is open, so /login can then ask for the link again.
 */

import { KEY as SHEET } from '@/lib/sheetHistory';

const LOGIN_PATH = '/login'; // lib/loginEntry's; written here so that module can stay as it is
const TAKE = '__koottTakeResetToken';
const MARK = '__koottResetLink';
export const RESET_LINK_EVENT = 'koott:reset-link';

/** What a token can look like: letters, digits and the signs a link may carry, of a sane length. */
const TOKEN = /^[A-Za-z0-9._~+/=-]{16,512}$/;

/** `navigation.activation` without the address the page was opened with (above), as script text; lib/googleReturn uses it too. */
export const HIDE_FIRST_ADDRESS = "function(){try{var n=window.navigation,a=n&&n.activation,e=n&&n.currentEntry;if(!a||!a.entry||!e||a.entry.url===e.url||a.entry.key!==e.key)return;var b={entry:e,from:a.from,navigationType:a.navigationType};Object.defineProperty(Object.getPrototypeOf(n),'activation',{get:function(){return b;},enumerable:true,configurable:true});}catch(e){}}";

/** The inline <head> script. An empty, cut or very long token is handed over as ''. */
export function resetLinkScript() {
  return `(function(){var t=null,take=function(){var x=t;t=null;try{delete window.${TAKE};}catch(e){}return x;},hide=${HIDE_FIRST_ADDRESS};function read(){try{if(location.pathname!==${JSON.stringify(LOGIN_PATH)})return;var m=/^#reset(?:=([^&]*))?(?:&|$)/.exec(location.hash);if(!m)return;history.replaceState(history.state,'',location.pathname+location.search);hide();var x='';try{x=decodeURIComponent(m[1]||'');}catch(e){}t=${TOKEN}.test(x)?x:'';window.${TAKE}=take;window.dispatchEvent(new Event(${JSON.stringify(RESET_LINK_EVENT)}));}catch(e){}}read();try{window.addEventListener('popstate',read,true);window.addEventListener('hashchange',read,true);}catch(e){}})();`;
}

/**
 * The token this page was opened with, once: null when there was none (or it was
 * taken), '' when the link had one that cannot be right.
 */
export function takeResetToken(win = typeof window === 'undefined' ? undefined : window) {
  const take = win?.[TAKE];
  return typeof take === 'function' ? take() : null;
}

/** Was the link's form open on this history entry when the page was left or reloaded? */
export const isMarked = () => Boolean(window.history.state?.[MARK]);

/** What the page itself keeps in this history entry: without our mark and an open sheet's key. */
export function pageState() {
  const { [MARK]: _mark, [SHEET]: _sheet, ...state } = window.history.state || {};
  return state;
}

/**
 * A new link in the same tab makes a new entry of the same page, and Next.js writes its own state
 * there a moment later. A sheet that opens first covers the entry, which then stays without it, and
 * Next.js answers a Back to such an entry with a reload: the form and its answer would be gone. So
 * the entry gets the `state` the page had before.
 */
export function fillEntry(state) {
  if (!state?.__NA || window.history.state?.__NA) return;
  try { window.history.replaceState({ ...window.history.state, ...state }, ''); } catch { /* too many in a short time */ }
}

/** Leave the mark in the present history entry, or take it out. */
export function markLink(open) {
  if (isMarked() === open) return;
  // Without the open sheet's own key, which lib/sheetHistory puts back itself.
  const state = pageState();
  try { window.history.replaceState(open ? { ...state, [MARK]: true } : state, ''); } catch { /* too many in a short time */ }
}
